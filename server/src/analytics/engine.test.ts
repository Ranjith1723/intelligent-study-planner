import { describe, expect, it } from 'vitest';
import {
  computeConsistency,
  detectDelayedTopics,
  prioritizeTasks,
} from './engine.js';
import type { StudyLog, StudyTask, Subject, Topic } from '../types.js';

const baseSubjects: Subject[] = [
  {
    id: 1,
    user_id: 1,
    name: 'Algorithms',
    code: 'CS301',
    color: '#6366f1',
    deadline: '2026-12-10',
    credits: 4,
    description: '',
    created_at: '2026-11-01 09:00:00',
  },
  {
    id: 2,
    user_id: 1,
    name: 'Operating Systems',
    code: 'CS302',
    color: '#10b981',
    deadline: '2026-12-25',
    credits: 3,
    description: '',
    created_at: '2026-11-01 09:00:00',
  },
];

const baseTopics: Topic[] = [
  {
    id: 10,
    subject_id: 1,
    user_id: 1,
    title: 'Dynamic Programming',
    estimated_hours: 10,
    completed_hours: 1,
    target_date: '2026-11-28', // Overdue relative to 2026-11-29
    difficulty: 5,
    status: 'in_progress',
    created_at: '2026-11-15 09:00:00',
  },
  {
    id: 20,
    subject_id: 2,
    user_id: 1,
    title: 'File Systems',
    estimated_hours: 4,
    completed_hours: 3,
    target_date: '2026-12-20',
    difficulty: 2,
    status: 'in_progress',
    created_at: '2026-11-25 09:00:00',
  },
  {
    id: 30,
    subject_id: 2,
    user_id: 1,
    title: 'CPU Scheduling',
    estimated_hours: 4,
    completed_hours: 4,
    target_date: '2026-11-20',
    difficulty: 2,
    status: 'completed',
    created_at: '2026-11-10 09:00:00',
  },
];

describe('Priority Scheduling & Analytics Engine', () => {
  it('ranks overdue, heavy-workload, low-completion tasks highest and packs daily capacity', () => {
    const tasks: StudyTask[] = [
      {
        id: 101,
        topic_id: 20,
        subject_id: 2,
        user_id: 1,
        title: 'Read inode structure notes',
        due_date: '2026-12-18',
        estimated_minutes: 60,
        actual_minutes: 0,
        status: 'pending',
        notes: '',
        completed_at: null,
        created_at: '2026-11-25 09:00:00',
      },
      {
        id: 102,
        topic_id: 10,
        subject_id: 1,
        user_id: 1,
        title: 'Solve DP on Trees problem set',
        due_date: '2026-11-28',
        estimated_minutes: 120,
        actual_minutes: 0,
        status: 'pending',
        notes: '',
        completed_at: null,
        created_at: '2026-11-20 09:00:00',
      },
    ];

    const ranked = prioritizeTasks(tasks, baseTopics, baseSubjects, 2.5, '2026-11-29');
    expect(ranked).toHaveLength(2);
    expect(ranked[0].task.id).toBe(102);
    expect(ranked[0].priority_score).toBeGreaterThan(ranked[1].priority_score);
    expect(ranked[0].priority_tier).toBe('critical');
    expect(ranked[0].recommended_today).toBe(true);
    // 120m + 60m = 180m > 150m (2.5h), so second task shouldn't be packed into today
    expect(ranked[1].recommended_today).toBe(false);
  });

  it('flags overdue and behind-pace topics while ignoring completed topics', () => {
    const alerts = detectDelayedTopics(baseTopics, baseSubjects, 4.0, '2026-11-29');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].topic_id).toBe(10);
    expect(alerts[0].severity).toBe('critical');
    expect(alerts[0].delay_reasons.some((r) => r.includes('Overdue'))).toBe(true);
  });

  it('computes 30-day consistency and current/longest streaks accurately', () => {
    const logs: StudyLog[] = [
      { id: 1, user_id: 1, subject_id: 1, topic_id: 10, task_id: null, study_date: '2026-11-20', minutes: 60, notes: '', created_at: '' },
      { id: 2, user_id: 1, subject_id: 1, topic_id: 10, task_id: null, study_date: '2026-11-21', minutes: 90, notes: '', created_at: '' },
      { id: 3, user_id: 1, subject_id: 1, topic_id: 10, task_id: null, study_date: '2026-11-22', minutes: 45, notes: '', created_at: '' },
      { id: 4, user_id: 1, subject_id: 1, topic_id: 10, task_id: null, study_date: '2026-11-28', minutes: 50, notes: '', created_at: '' },
      { id: 5, user_id: 1, subject_id: 1, topic_id: 10, task_id: null, study_date: '2026-11-29', minutes: 70, notes: '', created_at: '' },
    ];

    const consistency = computeConsistency(logs, [], 30, '2026-11-29');
    expect(consistency.series).toHaveLength(30);
    expect(consistency.current_streak).toBe(2);
    expect(consistency.longest_streak).toBe(3);
    expect(consistency.active_days_period).toBe(5);
    expect(consistency.total_minutes_period).toBe(315);
  });
});
