import type {
  DailyConsistencyPoint,
  DelayedTopicAlert,
  PrioritizedTask,
  StudyLog,
  StudyRecommendation,
  StudyTask,
  Subject,
  SubjectProgress,
  Topic,
} from '../types.js';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function diffDays(fromDateStr: string, toDateStrVal: string): number {
  const a = new Date(`${fromDateStr.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toDateStrVal.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function getTier(score: number): 'critical' | 'high' | 'medium' | 'low' {
  if (score >= 75) return 'critical';
  if (score >= 55) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

export function computeSubjectProgress(
  subjects: Subject[],
  topics: Topic[],
  tasks: StudyTask[],
  delayedTopicIds: Set<number>,
  referenceDate: string = toDateStr(new Date())
): SubjectProgress[] {
  return subjects.map((subject) => {
    const subTopics = topics.filter((t) => t.subject_id === subject.id);
    const totalEstimated = subTopics.reduce((acc, t) => acc + t.estimated_hours, 0);
    const totalCompleted = subTopics.reduce(
      (acc, t) => acc + Math.min(t.completed_hours, t.estimated_hours),
      0
    );
    const completedTopics = subTopics.filter((t) => t.status === 'completed').length;
    const completionRate =
      totalEstimated > 0
        ? Math.round((totalCompleted / totalEstimated) * 100)
        : subTopics.length > 0
          ? Math.round((completedTopics / subTopics.length) * 100)
          : 0;

    const pendingTasksCount = tasks.filter(
      (tk) => tk.subject_id === subject.id && tk.status !== 'completed'
    ).length;

    const delayedTopicsCount = subTopics.filter((t) => delayedTopicIds.has(t.id)).length;

    return {
      subject,
      total_topics: subTopics.length,
      completed_topics: completedTopics,
      total_estimated_hours: Number(totalEstimated.toFixed(1)),
      total_completed_hours: Number(totalCompleted.toFixed(1)),
      completion_rate: clamp(completionRate, 0, 100),
      pending_tasks_count: pendingTasksCount,
      delayed_topics_count: delayedTopicsCount,
      days_until_deadline: diffDays(referenceDate, subject.deadline),
    };
  });
}

export function detectDelayedTopics(
  topics: Topic[],
  subjects: Subject[],
  dailyStudyHours: number,
  referenceDate: string = toDateStr(new Date())
): DelayedTopicAlert[] {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const alerts: DelayedTopicAlert[] = [];

  for (const topic of topics) {
    if (topic.status === 'completed') continue;
    const subject = subjectMap.get(topic.subject_id);
    if (!subject) continue;

    const daysRemaining = diffDays(referenceDate, topic.target_date);
    const remainingHours = Math.max(0, topic.estimated_hours - topic.completed_hours);
    const completionRate =
      topic.estimated_hours > 0
        ? clamp(Math.round((topic.completed_hours / topic.estimated_hours) * 100), 0, 100)
        : 0;

    const createdDate = topic.created_at.slice(0, 10);
    const totalSpan = Math.max(1, diffDays(createdDate, topic.target_date));
    const elapsed = clamp(diffDays(createdDate, referenceDate), 0, totalSpan);
    const expectedRate = Math.round((elapsed / totalSpan) * 100);

    const reasons: string[] = [];
    let severity: 'critical' | 'warning' = 'warning';

    if (daysRemaining < 0) {
      severity = 'critical';
      reasons.push(`Overdue by ${Math.abs(daysRemaining)} day${Math.abs(daysRemaining) === 1 ? '' : 's'}`);
    }

    if (expectedRate - completionRate >= 20 && remainingHours > 0) {
      reasons.push(`Behind pace (${completionRate}% done vs ${expectedRate}% expected)`);
      if (daysRemaining <= 1) severity = 'critical';
    }

    const requiredDailyHours = remainingHours / Math.max(1, daysRemaining);
    if (daysRemaining >= 0 && requiredDailyHours > dailyStudyHours * 0.6 && remainingHours > 1) {
      reasons.push(
        `Heavy workload (${remainingHours.toFixed(1)}h left requires ${requiredDailyHours.toFixed(1)}h/day)`
      );
    }

    if (reasons.length > 0) {
      const recommendedDailyMinutes = Math.min(
        Math.round(dailyStudyHours * 60),
        Math.max(30, Math.ceil((remainingHours * 60) / Math.max(1, daysRemaining)))
      );

      alerts.push({
        topic_id: topic.id,
        topic_title: topic.title,
        subject_id: subject.id,
        subject_name: subject.name,
        subject_code: subject.code,
        subject_color: subject.color,
        target_date: topic.target_date,
        days_remaining: daysRemaining,
        completion_rate: completionRate,
        expected_rate: expectedRate,
        remaining_hours: Number(remainingHours.toFixed(1)),
        severity,
        delay_reasons: reasons,
        recommended_daily_minutes: recommendedDailyMinutes,
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return a.days_remaining - b.days_remaining;
  });
}

export function prioritizeTasks(
  tasks: StudyTask[],
  topics: Topic[],
  subjects: Subject[],
  dailyStudyHours: number,
  referenceDate: string = toDateStr(new Date())
): PrioritizedTask[] {
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // Precompute subject completion rates
  const subjectCompletionMap = new Map<number, number>();
  for (const subject of subjects) {
    const subTopics = topics.filter((t) => t.subject_id === subject.id);
    const est = subTopics.reduce((acc, t) => acc + t.estimated_hours, 0);
    const comp = subTopics.reduce(
      (acc, t) => acc + Math.min(t.completed_hours, t.estimated_hours),
      0
    );
    subjectCompletionMap.set(subject.id, est > 0 ? clamp(comp / est, 0, 1) : 0);
  }

  const activeTasks = tasks.filter((tk) => tk.status !== 'completed');

  const scored: PrioritizedTask[] = activeTasks.map((task) => {
    const topic = topicMap.get(task.topic_id);
    const subject = subjectMap.get(task.subject_id);

    const effectiveDeadline = [task.due_date, topic?.target_date, subject?.deadline]
      .filter((d): d is string => Boolean(d))
      .sort()[0] ?? task.due_date;

    const daysToTaskDue = diffDays(referenceDate, task.due_date);
    const daysToEffective = diffDays(referenceDate, effectiveDeadline);
    const effectiveDays = Math.min(daysToTaskDue, daysToEffective);

    // 1. Deadline urgency (0..1)
    const deadlineUrgency =
      effectiveDays <= 0 ? 1.0 : clamp(1 / (1 + effectiveDays / 3.5), 0.05, 1.0);

    // 2. Remaining workload pressure (0..1)
    const remainingTopicHours = topic
      ? Math.max(0.25, topic.estimated_hours - topic.completed_hours)
      : task.estimated_minutes / 60;
    const availableHours = Math.max(0.5, Math.max(1, effectiveDays) * dailyStudyHours);
    const workloadPressure = clamp(remainingTopicHours / availableHours, 0.05, 1.0);

    // 3. Syllabus completion lag (0..1)
    const subComp = subject ? (subjectCompletionMap.get(subject.id) ?? 0) : 0;
    const topicComp =
      topic && topic.estimated_hours > 0
        ? clamp(topic.completed_hours / topic.estimated_hours, 0, 1)
        : 0;
    const syllabusLag = clamp(0.6 * (1 - subComp) + 0.4 * (1 - topicComp), 0, 1);

    // 4. Difficulty factor (0..1)
    const difficultyFactor = topic ? clamp((topic.difficulty - 1) / 4, 0, 1) : 0.5;

    const rawScore =
      0.45 * deadlineUrgency +
      0.30 * workloadPressure +
      0.20 * syllabusLag +
      0.05 * difficultyFactor;

    const priorityScore = Math.round(clamp(rawScore * 100, 1, 100));

    const dueLabel =
      daysToTaskDue < 0
        ? `Overdue ${Math.abs(daysToTaskDue)}d`
        : daysToTaskDue === 0
          ? 'Due today'
          : `Due in ${daysToTaskDue}d`;

    const subPct = Math.round(subComp * 100);
    const reason = `${dueLabel} • ${remainingTopicHours.toFixed(1)}h topic left • ${subPct}% syllabus done`;

    return {
      task,
      subject_name: subject?.name ?? 'Unknown Subject',
      subject_code: subject?.code ?? 'SUB',
      subject_color: subject?.color ?? '#6366f1',
      topic_title: topic?.title ?? 'General Topic',
      priority_score: priorityScore,
      priority_tier: getTier(priorityScore),
      breakdown: {
        deadline_urgency: Number(deadlineUrgency.toFixed(2)),
        workload_pressure: Number(workloadPressure.toFixed(2)),
        syllabus_lag: Number(syllabusLag.toFixed(2)),
        difficulty_factor: Number(difficultyFactor.toFixed(2)),
      },
      reason,
      recommended_today: false,
    };
  });

  scored.sort((a, b) => b.priority_score - a.priority_score);

  // Greedily pack today's recommended queue within user's daily study capacity
  const capacityMinutes = Math.max(30, Math.round(dailyStudyHours * 60));
  let allocated = 0;
  for (let i = 0; i < scored.length; i++) {
    const mins = scored[i].task.estimated_minutes;
    if (i === 0 || allocated + mins <= capacityMinutes) {
      scored[i].recommended_today = true;
      allocated += mins;
    }
  }

  return scored;
}

export function buildRecommendations(
  delayedTopics: DelayedTopicAlert[],
  prioritizedTasks: PrioritizedTask[],
  topics: Topic[],
  subjects: Subject[]
): StudyRecommendation[] {
  const recs: StudyRecommendation[] = [];
  const seenTopics = new Set<number>();

  // 1. Prioritize delayed topics first
  for (const alert of delayedTopics) {
    if (recs.length >= 4) break;
    seenTopics.add(alert.topic_id);
    recs.push({
      id: `delay-${alert.topic_id}`,
      subject_id: alert.subject_id,
      subject_name: alert.subject_name,
      subject_code: alert.subject_code,
      subject_color: alert.subject_color,
      topic_id: alert.topic_id,
      topic_title: alert.topic_title,
      priority_score: alert.severity === 'critical' ? 95 : 80,
      suggested_minutes: alert.recommended_daily_minutes,
      action_label: alert.severity === 'critical' ? 'Urgent Catch-Up' : 'Accelerate Pace',
      rationale: alert.delay_reasons[0] ?? 'Behind target schedule',
    });
  }

  // 2. Fill remaining slots with highest-priority tasks' topics
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  for (const pt of prioritizedTasks) {
    if (recs.length >= 4) break;
    if (seenTopics.has(pt.task.topic_id)) continue;
    const topic = topicMap.get(pt.task.topic_id);
    const subject = subjectMap.get(pt.task.subject_id);
    if (!topic || !subject) continue;

    seenTopics.add(topic.id);
    recs.push({
      id: `prio-${topic.id}`,
      subject_id: subject.id,
      subject_name: subject.name,
      subject_code: subject.code,
      subject_color: subject.color,
      topic_id: topic.id,
      topic_title: topic.title,
      priority_score: pt.priority_score,
      suggested_minutes: Math.max(30, pt.task.estimated_minutes),
      action_label: 'High-Impact Focus',
      rationale: pt.reason,
    });
  }

  return recs;
}

export function computeConsistency(
  logs: StudyLog[],
  tasks: StudyTask[],
  days: number = 30,
  referenceDate: string = toDateStr(new Date())
): {
  series: DailyConsistencyPoint[];
  current_streak: number;
  longest_streak: number;
  total_minutes_period: number;
  active_days_period: number;
} {
  const minutesByDate = new Map<string, number>();
  for (const log of logs) {
    const d = log.study_date.slice(0, 10);
    minutesByDate.set(d, (minutesByDate.get(d) ?? 0) + log.minutes);
  }

  const completedByDate = new Map<string, number>();
  for (const task of tasks) {
    if (task.status === 'completed' && task.completed_at) {
      const d = task.completed_at.slice(0, 10);
      completedByDate.set(d, (completedByDate.get(d) ?? 0) + 1);
    }
  }

  const series: DailyConsistencyPoint[] = [];
  const ref = new Date(`${referenceDate}T00:00:00Z`);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(ref);
    d.setUTCDate(d.getUTCDate() - i);
    const dateStr = toDateStr(d);
    series.push({
      date: dateStr,
      minutes: minutesByDate.get(dateStr) ?? 0,
      tasks_completed: completedByDate.get(dateStr) ?? 0,
    });
  }

  // Compute streaks over the series
  let longestStreak = 0;
  let running = 0;
  for (const pt of series) {
    if (pt.minutes > 0) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  // Current streak: count backwards from today (or yesterday if today has 0 so far)
  let currentStreak = 0;
  let idx = series.length - 1;
  if (idx >= 0 && series[idx].minutes === 0) {
    idx--;
  }
  while (idx >= 0 && series[idx].minutes > 0) {
    currentStreak++;
    idx--;
  }

  const totalMinutesPeriod = series.reduce((acc, p) => acc + p.minutes, 0);
  const activeDaysPeriod = series.filter((p) => p.minutes > 0).length;

  return {
    series,
    current_streak: currentStreak,
    longest_streak: longestStreak,
    total_minutes_period: totalMinutesPeriod,
    active_days_period: activeDaysPeriod,
  };
}
