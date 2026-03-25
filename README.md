# Team Daily Management UI

This repository contains a fast-to-implement full-stack scaffold for team daily management and operations:

- `backend`: Node.js + Express + Prisma + SQLite + JWT
- `frontend`: React + Vite + TypeScript + Ant Design + FullCalendar + React Flow

## Why this stack

- Easy and quick to implement
- SQLite is lightweight for early-stage prototypes
- Deployable on BT Panel (宝塔面板) with Node project manager and Nginx reverse proxy

## Implemented features

1. Personal task overview (sorted by time, per logged-in user)
2. Calendar view (month/week/day)
3. Task link graph:
   - draggable nodes
   - connect by arrows (admin only)
   - cycle prevention (keeps graph DAG-like)
   - node hover shows task summary
4. Auth + role permissions:
   - Employee: view all tasks + own task list
   - Admin: add/delete tasks and create task links

## Backend setup

```bash
cd backend
npm install
npm run db:push
npm run db:seed
npm run dev
```

Seeded admins:

- ID: `10001` Password: `Admin@10001`
- ID: `10002` Password: `Admin@10002`

Seeded employees:

- ID: `20001` Password: `Emp@20001`
- ID: `20002` Password: `Emp@20002`
- ID: `20003` Password: `Emp@20003`

## Frontend setup

```bash
cd frontend
npm install
npm run dev
```

If needed, create `.env` in `frontend` based on `.env.example`.

## BT Panel deployment (simple path)

1. In backend:
   - `npm install`
   - `npm run db:push`
   - `npm run db:seed`
   - `npm run build`
2. In BT Panel Node project manager:
   - Start command: `npm run start`
   - Working directory: `backend`
3. In frontend:
   - `npm install`
   - `npm run build`
4. In Nginx site config:
   - Serve `frontend/dist` as static files
   - Reverse proxy `/api` to backend port (default `4000`)

This is an initial scaffold. You can now iteratively improve UI details and graph logic (e.g., DAG cycle checks, richer node tooltip, and owner color palette).
