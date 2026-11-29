import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.js';

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

export function seedDatabase(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existing.count > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, daily_study_hours)
    VALUES (?, ?, ?, ?)
  `);
  const demoUserRes = insertUser.run(
    'Aarav Sharma',
    'demo@studyflow.ai',
    hashPassword('demo1234'),
    4.5
  );
  const userId = Number(demoUserRes.lastInsertRowid);

  const insertSubject = db.prepare(`
    INSERT INTO subjects (user_id, name, code, color, deadline, credits, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const subjects = [
    {
      name: 'Data Structures & Algorithms',
      code: 'CS301',
      color: '#6366f1',
      deadline: offsetDate(10),
      credits: 4,
      description: 'Graphs, dynamic programming, greedy algorithms, and complexity analysis.',
    },
    {
      name: 'Database Management Systems',
      code: 'CS304',
      color: '#06b6d4',
      deadline: offsetDate(16),
      credits: 3,
      description: 'Relational algebra, B+ trees, normalization, and transaction concurrency.',
    },
    {
      name: 'Machine Learning',
      code: 'AI402',
      color: '#f59e0b',
      deadline: offsetDate(6),
      credits: 4,
      description: 'Supervised learning, regularization, SVMs, neural networks, and evaluation.',
    },
    {
      name: 'Operating Systems',
      code: 'CS302',
      color: '#10b981',
      deadline: offsetDate(22),
      credits: 3,
      description: 'CPU scheduling, virtual memory, deadlocks, and file system internals.',
    },
  ];

  const subjectIds: number[] = [];
  for (const s of subjects) {
    const res = insertSubject.run(
      userId,
      s.name,
      s.code,
      s.color,
      s.deadline,
      s.credits,
      s.description
    );
    subjectIds.push(Number(res.lastInsertRowid));
  }

  const [dsaId, dbmsId, mlId, osId] = subjectIds;

  const insertTopic = db.prepare(`
    INSERT INTO topics (subject_id, user_id, title, estimated_hours, completed_hours, target_date, difficulty, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const topicsData = [
    // DSA
    {
      subject_id: dsaId,
      title: 'Dynamic Programming on Trees & DAGs',
      estimated_hours: 8,
      completed_hours: 2.0,
      target_date: offsetDate(2),
      difficulty: 5,
      status: 'in_progress',
      created_at: offsetDate(-12),
    },
    {
      subject_id: dsaId,
      title: 'Shortest Paths & Network Flow',
      estimated_hours: 6,
      completed_hours: 4.5,
      target_date: offsetDate(5),
      difficulty: 4,
      status: 'in_progress',
      created_at: offsetDate(-10),
    },
    {
      subject_id: dsaId,
      title: 'Segment Trees & Fenwick Trees',
      estimated_hours: 5,
      completed_hours: 5.0,
      target_date: offsetDate(-2),
      difficulty: 4,
      status: 'completed',
      created_at: offsetDate(-14),
    },
    // DBMS
    {
      subject_id: dbmsId,
      title: 'B+ Trees & Hash Indexing',
      estimated_hours: 5,
      completed_hours: 1.5,
      target_date: offsetDate(-1), // Overdue!
      difficulty: 4,
      status: 'in_progress',
      created_at: offsetDate(-14),
    },
    {
      subject_id: dbmsId,
      title: 'ACID, 2PL & MVCC Concurrency',
      estimated_hours: 6,
      completed_hours: 3.0,
      target_date: offsetDate(8),
      difficulty: 4,
      status: 'in_progress',
      created_at: offsetDate(-8),
    },
    {
      subject_id: dbmsId,
      title: 'Normal Forms (BCNF & 4NF)',
      estimated_hours: 4,
      completed_hours: 4.0,
      target_date: offsetDate(-4),
      difficulty: 2,
      status: 'completed',
      created_at: offsetDate(-15),
    },
    // ML
    {
      subject_id: mlId,
      title: 'Backpropagation & Optimization',
      estimated_hours: 7,
      completed_hours: 1.5,
      target_date: offsetDate(3),
      difficulty: 5,
      status: 'in_progress',
      created_at: offsetDate(-11),
    },
    {
      subject_id: mlId,
      title: 'Support Vector Machines & Kernels',
      estimated_hours: 5,
      completed_hours: 0.5,
      target_date: offsetDate(4),
      difficulty: 4,
      status: 'in_progress',
      created_at: offsetDate(-9),
    },
    {
      subject_id: mlId,
      title: 'Bias-Variance & Cross-Validation',
      estimated_hours: 4,
      completed_hours: 4.0,
      target_date: offsetDate(-3),
      difficulty: 2,
      status: 'completed',
      created_at: offsetDate(-14),
    },
    // OS
    {
      subject_id: osId,
      title: 'Virtual Memory & Page Replacement',
      estimated_hours: 6,
      completed_hours: 3.5,
      target_date: offsetDate(12),
      difficulty: 3,
      status: 'in_progress',
      created_at: offsetDate(-7),
    },
    {
      subject_id: osId,
      title: 'Deadlocks & Banker Algorithm',
      estimated_hours: 4,
      completed_hours: 0,
      target_date: offsetDate(16),
      difficulty: 3,
      status: 'not_started',
      created_at: offsetDate(-3),
    },
  ];

  const topicIds: number[] = [];
  for (const t of topicsData) {
    const res = insertTopic.run(
      t.subject_id,
      userId,
      t.title,
      t.estimated_hours,
      t.completed_hours,
      t.target_date,
      t.difficulty,
      t.status,
      `${t.created_at} 09:00:00`
    );
    topicIds.push(Number(res.lastInsertRowid));
  }

  const insertTask = db.prepare(`
    INSERT INTO tasks (topic_id, subject_id, user_id, title, due_date, estimated_minutes, actual_minutes, status, notes, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tasksData = [
    {
      topic_id: topicIds[0],
      subject_id: dsaId,
      title: 'Solve 6 DP on Trees problems (CSES & LeetCode)',
      due_date: offsetDate(1),
      estimated_minutes: 90,
      actual_minutes: 0,
      status: 'pending',
      notes: 'Focus on rerooting DP technique.',
      completed_at: null,
    },
    {
      topic_id: topicIds[3],
      subject_id: dbmsId,
      title: 'Trace B+ Tree insertion & node split examples',
      due_date: offsetDate(-1),
      estimated_minutes: 60,
      actual_minutes: 0,
      status: 'pending',
      notes: 'Overdue from yesterday — prioritize first.',
      completed_at: null,
    },
    {
      topic_id: topicIds[6],
      subject_id: mlId,
      title: 'Derive chain rule gradients for 2-layer MLP',
      due_date: offsetDate(1),
      estimated_minutes: 75,
      actual_minutes: 0,
      status: 'in_progress',
      notes: 'Verify matrix dimensions on paper.',
      completed_at: null,
    },
    {
      topic_id: topicIds[7],
      subject_id: mlId,
      title: 'Implement RBF Kernel SVM in Python notebook',
      due_date: offsetDate(2),
      estimated_minutes: 80,
      actual_minutes: 0,
      status: 'pending',
      notes: 'Compare C and gamma hyperparameters.',
      completed_at: null,
    },
    {
      topic_id: topicIds[1],
      subject_id: dsaId,
      title: 'Review Dijkstra & Dinic max-flow complexity',
      due_date: offsetDate(3),
      estimated_minutes: 50,
      actual_minutes: 0,
      status: 'pending',
      notes: '',
      completed_at: null,
    },
    {
      topic_id: topicIds[4],
      subject_id: dbmsId,
      title: 'Practice serializability & precedence graph problems',
      due_date: offsetDate(5),
      estimated_minutes: 60,
      actual_minutes: 0,
      status: 'pending',
      notes: '',
      completed_at: null,
    },
    {
      topic_id: topicIds[9],
      subject_id: osId,
      title: 'Simulate LRU vs Optimal page replacement',
      due_date: offsetDate(7),
      estimated_minutes: 45,
      actual_minutes: 0,
      status: 'pending',
      notes: '',
      completed_at: null,
    },
    {
      topic_id: topicIds[2],
      subject_id: dsaId,
      title: 'Implement lazy propagation segment tree',
      due_date: offsetDate(-2),
      estimated_minutes: 60,
      actual_minutes: 65,
      status: 'completed',
      notes: 'Passed all test cases.',
      completed_at: `${offsetDate(-2)} 18:30:00`,
    },
    {
      topic_id: topicIds[8],
      subject_id: mlId,
      title: 'Summarize k-fold CV & stratified sampling notes',
      due_date: offsetDate(-3),
      estimated_minutes: 45,
      actual_minutes: 45,
      status: 'completed',
      notes: '',
      completed_at: `${offsetDate(-3)} 20:10:00`,
    },
  ];

  for (const tk of tasksData) {
    insertTask.run(
      tk.topic_id,
      tk.subject_id,
      userId,
      tk.title,
      tk.due_date,
      tk.estimated_minutes,
      tk.actual_minutes,
      tk.status,
      tk.notes,
      tk.completed_at
    );
  }

  // Seed 21 days of realistic study consistency logs
  const insertLog = db.prepare(`
    INSERT INTO study_logs (user_id, subject_id, topic_id, task_id, study_date, minutes, notes)
    VALUES (?, ?, ?, NULL, ?, ?, ?)
  `);

  const logPattern = [
    { offset: -20, sub: dsaId, topic: topicIds[2], mins: 120, note: 'Segment tree basics' },
    { offset: -18, sub: dbmsId, topic: topicIds[5], mins: 90, note: 'Normalization drills' },
    { offset: -16, sub: mlId, topic: topicIds[8], mins: 110, note: 'Cross-validation lab' },
    { offset: -14, sub: dsaId, topic: topicIds[2], mins: 150, note: 'Lazy propagation' },
    { offset: -12, sub: osId, topic: topicIds[9], mins: 85, note: 'Paging hardware' },
    { offset: -10, sub: dsaId, topic: topicIds[1], mins: 135, note: 'Bellman-Ford & Dijkstra' },
    { offset: -9, sub: dbmsId, topic: topicIds[4], mins: 95, note: 'Locking protocols' },
    { offset: -7, sub: mlId, topic: topicIds[6], mins: 90, note: 'Gradient descent variants' },
    { offset: -6, sub: dsaId, topic: topicIds[0], mins: 120, note: 'Tree DP intro' },
    { offset: -5, sub: osId, topic: topicIds[9], mins: 125, note: 'TLB & multi-level page tables' },
    { offset: -4, sub: dbmsId, topic: topicIds[5], mins: 80, note: 'BCNF decomposition' },
    { offset: -3, sub: mlId, topic: topicIds[8], mins: 130, note: 'Regularization & CV' },
    { offset: -2, sub: dsaId, topic: topicIds[2], mins: 140, note: 'Fenwick tree practice' },
    { offset: -1, sub: dbmsId, topic: topicIds[4], mins: 85, note: 'MVCC snapshots' },
    { offset: 0, sub: dsaId, topic: topicIds[1], mins: 60, note: 'Morning revision' },
  ];

  for (const l of logPattern) {
    insertLog.run(userId, l.sub, l.topic, offsetDate(l.offset), l.mins, l.note);
  }
}
