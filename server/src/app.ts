import express from 'express';
import cors from 'cors';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  hashPassword,
  requireAuth,
  signToken,
  toPublicUser,
  verifyPassword,
  type AuthedRequest,
} from './auth.js';
import {
  buildRecommendations,
  computeConsistency,
  computeSubjectProgress,
  detectDelayedTopics,
  prioritizeTasks,
  toDateStr,
} from './analytics/engine.js';
import type { StudyLog, StudyTask, Subject, Topic, User } from './types.js';

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  daily_study_hours: z.number().min(0.5).max(16).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const preferencesSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  daily_study_hours: z.number().min(0.5).max(16).optional(),
});

const subjectCreateSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(1).max(20),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#6366f1'),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  credits: z.number().int().min(1).max(10).default(3),
  description: z.string().max(500).default(''),
});

const subjectUpdateSchema = subjectCreateSchema.partial();

const topicCreateSchema = z.object({
  subject_id: z.number().int().positive(),
  title: z.string().min(1).max(160),
  estimated_hours: z.number().min(0.25).max(200),
  completed_hours: z.number().min(0).max(200).default(0),
  target_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  difficulty: z.number().int().min(1).max(5).default(3),
  status: z.enum(['not_started', 'in_progress', 'completed']).optional(),
});

const topicUpdateSchema = topicCreateSchema.omit({ subject_id: true }).partial();

const taskCreateSchema = z.object({
  topic_id: z.number().int().positive(),
  subject_id: z.number().int().positive().optional(),
  title: z.string().min(1).max(200),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  estimated_minutes: z.number().int().min(5).max(600).default(45),
  notes: z.string().max(1000).default(''),
  status: z.enum(['pending', 'in_progress', 'completed']).optional(),
});

const taskUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  estimated_minutes: z.number().int().min(5).max(600).optional(),
  actual_minutes: z.number().int().min(0).max(1200).optional(),
  status: z.enum(['pending', 'in_progress', 'completed']).optional(),
  notes: z.string().max(1000).optional(),
});

const completeTaskSchema = z.object({
  actual_minutes: z.number().int().min(1).max(600).optional(),
  notes: z.string().max(500).optional(),
});

const studyLogCreateSchema = z.object({
  subject_id: z.number().int().positive(),
  topic_id: z.number().int().positive().nullable().optional(),
  study_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  minutes: z.number().int().min(1).max(720),
  notes: z.string().max(500).default(''),
});

export function createApp(db: DatabaseSync) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // --- Auth Routes ---
  app.post('/api/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { name, email, password, daily_study_hours } = parsed.data;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const result = db
      .prepare(
        'INSERT INTO users (name, email, password_hash, daily_study_hours) VALUES (?, ?, ?, ?)'
      )
      .run(name, email.toLowerCase(), hashPassword(password), daily_study_hours ?? 4.0);

    const user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as User;

    res.status(201).json({
      token: signToken(user.id),
      user: toPublicUser(user),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid email or password format' });
      return;
    }
    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(parsed.data.email.toLowerCase()) as User | undefined;

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    res.json({
      token: signToken(user.id),
      user: toPublicUser(user),
    });
  });

  app.post('/api/auth/demo', (_req, res) => {
    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get('demo@studyflow.ai') as User | undefined;
    if (!user) {
      res.status(404).json({ error: 'Demo account is not seeded' });
      return;
    }
    res.json({
      token: signToken(user.id),
      user: toPublicUser(user),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as
      | User
      | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.patch('/api/auth/preferences', requireAuth, (req: AuthedRequest, res) => {
    const parsed = preferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as unknown as User;
    const nextName = parsed.data.name ?? current.name;
    const nextHours = parsed.data.daily_study_hours ?? current.daily_study_hours;
    db.prepare('UPDATE users SET name = ?, daily_study_hours = ? WHERE id = ?').run(
      nextName,
      nextHours,
      req.userId!
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as unknown as User;
    res.json({ user: toPublicUser(updated) });
  });

  // --- Subjects Routes ---
  app.get('/api/subjects', requireAuth, (req: AuthedRequest, res) => {
    const subjects = db
      .prepare('SELECT * FROM subjects WHERE user_id = ? ORDER BY deadline ASC')
      .all(req.userId!) as unknown as Subject[];
    res.json({ subjects });
  });

  app.post('/api/subjects', requireAuth, (req: AuthedRequest, res) => {
    const parsed = subjectCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { name, code, color, deadline, credits, description } = parsed.data;
    const result = db
      .prepare(
        `INSERT INTO subjects (user_id, name, code, color, deadline, credits, description)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.userId!, name, code.toUpperCase(), color, deadline, credits, description);

    const subject = db
      .prepare('SELECT * FROM subjects WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as Subject;
    res.status(201).json({ subject });
  });

  app.patch('/api/subjects/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM subjects WHERE id = ? AND user_id = ?')
      .get(id, req.userId!) as unknown as Subject | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }
    const parsed = subjectUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    db.prepare(
      `UPDATE subjects
       SET name = ?, code = ?, color = ?, deadline = ?, credits = ?, description = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      d.name ?? existing.name,
      d.code ? d.code.toUpperCase() : existing.code,
      d.color ?? existing.color,
      d.deadline ?? existing.deadline,
      d.credits ?? existing.credits,
      d.description ?? existing.description,
      id,
      req.userId!
    );
    const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(id) as unknown as Subject;
    res.json({ subject });
  });

  app.delete('/api/subjects/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM subjects WHERE id = ? AND user_id = ?')
      .run(id, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }
    res.status(204).send();
  });

  // --- Topics Routes ---
  app.get('/api/topics', requireAuth, (req: AuthedRequest, res) => {
    const subjectId = req.query.subject_id ? Number(req.query.subject_id) : null;
    const topics = subjectId
      ? (db
          .prepare('SELECT * FROM topics WHERE user_id = ? AND subject_id = ? ORDER BY target_date ASC')
          .all(req.userId!, subjectId) as unknown as Topic[])
      : (db
          .prepare('SELECT * FROM topics WHERE user_id = ? ORDER BY target_date ASC')
          .all(req.userId!) as unknown as Topic[]);
    res.json({ topics });
  });

  app.post('/api/topics', requireAuth, (req: AuthedRequest, res) => {
    const parsed = topicCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { subject_id, title, estimated_hours, completed_hours, target_date, difficulty, status } =
      parsed.data;

    const subject = db
      .prepare('SELECT id FROM subjects WHERE id = ? AND user_id = ?')
      .get(subject_id, req.userId!);
    if (!subject) {
      res.status(404).json({ error: 'Parent subject not found' });
      return;
    }

    const derivedStatus =
      status ??
      (completed_hours >= estimated_hours
        ? 'completed'
        : completed_hours > 0
          ? 'in_progress'
          : 'not_started');

    const result = db
      .prepare(
        `INSERT INTO topics (subject_id, user_id, title, estimated_hours, completed_hours, target_date, difficulty, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        subject_id,
        req.userId!,
        title,
        estimated_hours,
        completed_hours,
        target_date,
        difficulty,
        derivedStatus
      );

    const topic = db
      .prepare('SELECT * FROM topics WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as Topic;
    res.status(201).json({ topic });
  });

  app.patch('/api/topics/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM topics WHERE id = ? AND user_id = ?')
      .get(id, req.userId!) as unknown as Topic | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Topic not found' });
      return;
    }
    const parsed = topicUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    const est = d.estimated_hours ?? existing.estimated_hours;
    const comp = d.completed_hours ?? existing.completed_hours;
    let nextStatus = d.status ?? existing.status;
    if (d.status === undefined && d.completed_hours !== undefined) {
      nextStatus = comp >= est ? 'completed' : comp > 0 ? 'in_progress' : 'not_started';
    }

    db.prepare(
      `UPDATE topics
       SET title = ?, estimated_hours = ?, completed_hours = ?, target_date = ?, difficulty = ?, status = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      d.title ?? existing.title,
      est,
      comp,
      d.target_date ?? existing.target_date,
      d.difficulty ?? existing.difficulty,
      nextStatus,
      id,
      req.userId!
    );

    const topic = db.prepare('SELECT * FROM topics WHERE id = ?').get(id) as unknown as Topic;
    res.json({ topic });
  });

  app.delete('/api/topics/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM topics WHERE id = ? AND user_id = ?')
      .run(id, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Topic not found' });
      return;
    }
    res.status(204).send();
  });

  // --- Tasks Routes ---
  app.get('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : null;
    const tasks = statusFilter
      ? (db
          .prepare('SELECT * FROM tasks WHERE user_id = ? AND status = ? ORDER BY due_date ASC')
          .all(req.userId!, statusFilter) as unknown as StudyTask[])
      : (db
          .prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY due_date ASC')
          .all(req.userId!) as unknown as StudyTask[]);
    res.json({ tasks });
  });

  app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
    const parsed = taskCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { topic_id, title, due_date, estimated_minutes, notes, status } = parsed.data;
    const topic = db
      .prepare('SELECT * FROM topics WHERE id = ? AND user_id = ?')
      .get(topic_id, req.userId!) as unknown as Topic | undefined;
    if (!topic) {
      res.status(404).json({ error: 'Parent topic not found' });
      return;
    }

    const result = db
      .prepare(
        `INSERT INTO tasks (topic_id, subject_id, user_id, title, due_date, estimated_minutes, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        topic.id,
        topic.subject_id,
        req.userId!,
        title,
        due_date,
        estimated_minutes,
        status ?? 'pending',
        notes
      );

    const task = db
      .prepare('SELECT * FROM tasks WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as StudyTask;
    res.status(201).json({ task });
  });

  app.patch('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
      .get(id, req.userId!) as unknown as StudyTask | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const parsed = taskUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    const nextStatus = d.status ?? existing.status;
    const completedAt =
      nextStatus === 'completed'
        ? existing.completed_at ?? new Date().toISOString().replace('T', ' ').slice(0, 19)
        : null;

    db.prepare(
      `UPDATE tasks
       SET title = ?, due_date = ?, estimated_minutes = ?, actual_minutes = ?, status = ?, notes = ?, completed_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      d.title ?? existing.title,
      d.due_date ?? existing.due_date,
      d.estimated_minutes ?? existing.estimated_minutes,
      d.actual_minutes ?? existing.actual_minutes,
      nextStatus,
      d.notes ?? existing.notes,
      completedAt,
      id,
      req.userId!
    );
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as unknown as StudyTask;
    res.json({ task });
  });

  app.post('/api/tasks/:id/complete', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const task = db
      .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
      .get(id, req.userId!) as unknown as StudyTask | undefined;
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    const parsed = completeTaskSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }

    const minutesSpent = parsed.data.actual_minutes ?? task.estimated_minutes;
    const todayStr = toDateStr(new Date());
    const nowTs = new Date().toISOString().replace('T', ' ').slice(0, 19);

    db.prepare(
      `UPDATE tasks SET status = 'completed', actual_minutes = ?, completed_at = ? WHERE id = ?`
    ).run(minutesSpent, nowTs, task.id);

    // Log study session if not already completed
    if (task.status !== 'completed') {
      db.prepare(
        `INSERT INTO study_logs (user_id, subject_id, topic_id, task_id, study_date, minutes, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        req.userId!,
        task.subject_id,
        task.topic_id,
        task.id,
        todayStr,
        minutesSpent,
        parsed.data.notes ?? `Completed task: ${task.title}`
      );

      // Update topic completed_hours
      const topic = db
        .prepare('SELECT * FROM topics WHERE id = ?')
        .get(task.topic_id) as unknown as Topic | undefined;
      if (topic) {
        const addedHours = minutesSpent / 60;
        const nextCompleted = Number((topic.completed_hours + addedHours).toFixed(2));
        const nextStatus =
          nextCompleted >= topic.estimated_hours
            ? 'completed'
            : nextCompleted > 0
              ? 'in_progress'
              : topic.status;
        db.prepare('UPDATE topics SET completed_hours = ?, status = ? WHERE id = ?').run(
          nextCompleted,
          nextStatus,
          topic.id
        );
      }
    }

    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id) as unknown as StudyTask;
    res.json({ task: updated });
  });

  app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?')
      .run(id, req.userId!);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.status(204).send();
  });

  // --- Study Logs Routes ---
  app.get('/api/study-logs', requireAuth, (req: AuthedRequest, res) => {
    const logs = db
      .prepare('SELECT * FROM study_logs WHERE user_id = ? ORDER BY study_date DESC, id DESC LIMIT 60')
      .all(req.userId!) as unknown as StudyLog[];
    res.json({ logs });
  });

  app.post('/api/study-logs', requireAuth, (req: AuthedRequest, res) => {
    const parsed = studyLogCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { subject_id, topic_id, study_date, minutes, notes } = parsed.data;
    const subject = db
      .prepare('SELECT id FROM subjects WHERE id = ? AND user_id = ?')
      .get(subject_id, req.userId!);
    if (!subject) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }

    const logDate = study_date ?? toDateStr(new Date());
    const result = db
      .prepare(
        `INSERT INTO study_logs (user_id, subject_id, topic_id, study_date, minutes, notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(req.userId!, subject_id, topic_id ?? null, logDate, minutes, notes);

    if (topic_id) {
      const topic = db
        .prepare('SELECT * FROM topics WHERE id = ? AND user_id = ?')
        .get(topic_id, req.userId!) as unknown as Topic | undefined;
      if (topic) {
        const nextCompleted = Number((topic.completed_hours + minutes / 60).toFixed(2));
        const nextStatus =
          nextCompleted >= topic.estimated_hours
            ? 'completed'
            : nextCompleted > 0
              ? 'in_progress'
              : topic.status;
        db.prepare('UPDATE topics SET completed_hours = ?, status = ? WHERE id = ?').run(
          nextCompleted,
          nextStatus,
          topic.id
        );
      }
    }

    const log = db
      .prepare('SELECT * FROM study_logs WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as StudyLog;
    res.status(201).json({ log });
  });

  // --- Analytics & Scheduling Routes ---
  app.get('/api/analytics/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as unknown as User;
    const subjects = db
      .prepare('SELECT * FROM subjects WHERE user_id = ? ORDER BY deadline ASC')
      .all(req.userId!) as unknown as Subject[];
    const topics = db
      .prepare('SELECT * FROM topics WHERE user_id = ? ORDER BY target_date ASC')
      .all(req.userId!) as unknown as Topic[];
    const tasks = db
      .prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY due_date ASC')
      .all(req.userId!) as unknown as StudyTask[];
    const logs = db
      .prepare('SELECT * FROM study_logs WHERE user_id = ? ORDER BY study_date ASC')
      .all(req.userId!) as unknown as StudyLog[];

    const refDate =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : toDateStr(new Date());

    const delayedTopics = detectDelayedTopics(topics, subjects, user.daily_study_hours, refDate);
    const delayedIds = new Set(delayedTopics.map((d) => d.topic_id));
    const subjectProgress = computeSubjectProgress(subjects, topics, tasks, delayedIds, refDate);
    const prioritizedTasks = prioritizeTasks(tasks, topics, subjects, user.daily_study_hours, refDate);
    const recommendations = buildRecommendations(delayedTopics, prioritizedTasks, topics, subjects);
    const consistency = computeConsistency(logs, tasks, 30, refDate);

    const totalEst = topics.reduce((a, t) => a + t.estimated_hours, 0);
    const totalComp = topics.reduce(
      (a, t) => a + Math.min(t.completed_hours, t.estimated_hours),
      0
    );
    const overallProgress = totalEst > 0 ? Math.round((totalComp / totalEst) * 100) : 0;

    res.json({
      summary: {
        overall_progress: overallProgress,
        total_subjects: subjects.length,
        total_topics: topics.length,
        completed_topics: topics.filter((t) => t.status === 'completed').length,
        pending_tasks: tasks.filter((t) => t.status !== 'completed').length,
        completed_tasks: tasks.filter((t) => t.status === 'completed').length,
        delayed_topics_count: delayedTopics.length,
        current_streak: consistency.current_streak,
        longest_streak: consistency.longest_streak,
        total_hours_30d: Number((consistency.total_minutes_period / 60).toFixed(1)),
        daily_capacity_hours: user.daily_study_hours,
      },
      subject_progress: subjectProgress,
      prioritized_tasks: prioritizedTasks,
      delayed_topics: delayedTopics,
      recommendations,
      consistency,
    });
  });

  app.get('/api/analytics/schedule', requireAuth, (req: AuthedRequest, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as unknown as User;
    const subjects = db
      .prepare('SELECT * FROM subjects WHERE user_id = ?')
      .all(req.userId!) as unknown as Subject[];
    const topics = db
      .prepare('SELECT * FROM topics WHERE user_id = ?')
      .all(req.userId!) as unknown as Topic[];
    const tasks = db
      .prepare('SELECT * FROM tasks WHERE user_id = ?')
      .all(req.userId!) as unknown as StudyTask[];

    const refDate =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : toDateStr(new Date());

    const prioritizedTasks = prioritizeTasks(tasks, topics, subjects, user.daily_study_hours, refDate);
    res.json({
      daily_capacity_hours: user.daily_study_hours,
      tasks: prioritizedTasks,
    });
  });

  return app;
}
