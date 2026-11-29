# StudyFlow AI — Intelligent Study Planner & Progress Analytics Platform

A full-stack web application and data analytics platform for tracking academic subjects, syllabus topics, deadlines, and daily study tasks, powered by a priority-based scheduling engine and delayed-topic risk radar.

## Features

- **Subject, Topic & Task Management**: Full CRUD for subjects, syllabus topics (with estimated vs. completed hours and difficulty ratings), and daily academic tasks.
- **Priority-Based Scheduling Engine**: Ranks pending tasks (`0–100` score) using:
  - **Deadline Proximity (45%)** — exponential urgency decay as deadlines approach or become overdue
  - **Remaining Workload Pressure (30%)** — remaining topic hours relative to available daily study capacity
  - **Syllabus-Completion Lag (20%)** — prioritizes subjects and topics falling behind overall completion
  - **Difficulty Factor (5%)** — prevents high-difficulty topics from being deferred until the last minute
- **Delayed Topic Detection & Recommendations**: Automatically flags overdue, behind-pace, or bottleneck topics and generates concrete daily catch-up recommendations.
- **Interactive Analytics Dashboard**: Visualizes per-subject syllabus progress, 30-day study consistency & streaks, pending tasks, and priority breakdowns.
- **Per-User Progress & Auth**: Token-based authentication (`scrypt` password hashing + HMAC-SHA256 tokens) with strict per-user SQLite data isolation and a pre-seeded 1-click Demo Workspace.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js, Express, Zod, built-in `node:sqlite` (`DatabaseSync`)
- **Testing**: Vitest, Supertest

## Quick Start

```bash
# 1. Install dependencies (root, server, and client)
npm install
npm --prefix server install
npm --prefix client install

# 2. Run both API server (port 4000) and Vite dev server (port 5173)
npm run dev
```

Open `http://localhost:5173` and click **Launch Demo Workspace** to explore the pre-seeded analytics dashboard, or register your own account.

## Scripts

- `npm run dev` — Start backend (`localhost:4000`) and frontend (`localhost:5173`) concurrently
- `npm test` — Run unit & API integration tests with Vitest
- `npm run build` — Compile TypeScript server and build production frontend bundle
- `npm start` — Serve the production build from Express on port `4000`
