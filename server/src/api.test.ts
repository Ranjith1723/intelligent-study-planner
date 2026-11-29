import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createDatabase } from './db.js';
import { createApp } from './app.js';

describe('StudyFlow REST API Integration', () => {
  it('supports user registration, CRUD, task completion side-effects, and dashboard analytics', async () => {
    const db = createDatabase(':memory:');
    const app = createApp(db);

    // 1. Register User A
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Alice Student',
      email: 'alice@example.com',
      password: 'password123',
      daily_study_hours: 4,
    });
    expect(regA.status).toBe(201);
    const tokenA = regA.body.token as string;
    expect(tokenA).toBeTruthy();

    // 2. Create Subject
    const subRes = await request(app)
      .post('/api/subjects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Linear Algebra',
        code: 'MATH201',
        color: '#6366f1',
        deadline: '2026-12-15',
        credits: 4,
      });
    expect(subRes.status).toBe(201);
    const subjectId = subRes.body.subject.id;

    // 3. Create Topic
    const topicRes = await request(app)
      .post('/api/topics')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        subject_id: subjectId,
        title: 'Eigenvalues & Eigenvectors',
        estimated_hours: 4,
        completed_hours: 0,
        target_date: '2026-12-05',
        difficulty: 4,
      });
    expect(topicRes.status).toBe(201);
    const topicId = topicRes.body.topic.id;

    // 4. Create Task
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        topic_id: topicId,
        title: 'Solve characteristic polynomial exercises',
        due_date: '2026-12-01',
        estimated_minutes: 60,
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.task.id;

    // 5. Complete Task -> should log 60m study session & add 1.0h to topic
    const completeRes = await request(app)
      .post(`/api/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ actual_minutes: 60 });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.task.status).toBe('completed');

    const dashRes = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.summary.completed_tasks).toBe(1);
    expect(dashRes.body.summary.overall_progress).toBe(25); // 1h / 4h = 25%
    expect(dashRes.body.consistency.total_minutes_period).toBe(60);

    // 6. Verify per-user isolation: User B cannot access User A's subject
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Bob Student',
      email: 'bob@example.com',
      password: 'password123',
    });
    const tokenB = regB.body.token as string;
    const delAttempt = await request(app)
      .delete(`/api/subjects/${subjectId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delAttempt.status).toBe(404);
  });
});
