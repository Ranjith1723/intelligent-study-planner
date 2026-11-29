export interface PublicUser {
  id: number;
  name: string;
  email: string;
  daily_study_hours: number;
  created_at: string;
}

export interface Subject {
  id: number;
  user_id: number;
  name: string;
  code: string;
  color: string;
  deadline: string;
  credits: number;
  description: string;
  created_at: string;
}

export type TopicStatus = 'not_started' | 'in_progress' | 'completed';

export interface Topic {
  id: number;
  subject_id: number;
  user_id: number;
  title: string;
  estimated_hours: number;
  completed_hours: number;
  target_date: string;
  difficulty: number;
  status: TopicStatus;
  created_at: string;
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface StudyTask {
  id: number;
  topic_id: number;
  subject_id: number;
  user_id: number;
  title: string;
  due_date: string;
  estimated_minutes: number;
  actual_minutes: number;
  status: TaskStatus;
  notes: string;
  completed_at: string | null;
  created_at: string;
}

export interface StudyLog {
  id: number;
  user_id: number;
  subject_id: number;
  topic_id: number | null;
  task_id: number | null;
  study_date: string;
  minutes: number;
  notes: string;
  created_at: string;
}

export interface PriorityBreakdown {
  deadline_urgency: number;
  workload_pressure: number;
  syllabus_lag: number;
  difficulty_factor: number;
}

export interface PrioritizedTask {
  task: StudyTask;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  topic_title: string;
  priority_score: number;
  priority_tier: 'critical' | 'high' | 'medium' | 'low';
  breakdown: PriorityBreakdown;
  reason: string;
  recommended_today: boolean;
}

export interface DelayedTopicAlert {
  topic_id: number;
  topic_title: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  target_date: string;
  days_remaining: number;
  completion_rate: number;
  expected_rate: number;
  remaining_hours: number;
  severity: 'critical' | 'warning';
  delay_reasons: string[];
  recommended_daily_minutes: number;
}

export interface SubjectProgress {
  subject: Subject;
  total_topics: number;
  completed_topics: number;
  total_estimated_hours: number;
  total_completed_hours: number;
  completion_rate: number;
  pending_tasks_count: number;
  delayed_topics_count: number;
  days_until_deadline: number;
}

export interface StudyRecommendation {
  id: string;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  topic_id: number;
  topic_title: string;
  priority_score: number;
  suggested_minutes: number;
  action_label: string;
  rationale: string;
}

export interface DailyConsistencyPoint {
  date: string;
  minutes: number;
  tasks_completed: number;
}

export interface DashboardData {
  summary: {
    overall_progress: number;
    total_subjects: number;
    total_topics: number;
    completed_topics: number;
    pending_tasks: number;
    completed_tasks: number;
    delayed_topics_count: number;
    current_streak: number;
    longest_streak: number;
    total_hours_30d: number;
    daily_capacity_hours: number;
  };
  subject_progress: SubjectProgress[];
  prioritized_tasks: PrioritizedTask[];
  delayed_topics: DelayedTopicAlert[];
  recommendations: StudyRecommendation[];
  consistency: {
    series: DailyConsistencyPoint[];
    current_streak: number;
    longest_streak: number;
    total_minutes_period: number;
    active_days_period: number;
  };
}
