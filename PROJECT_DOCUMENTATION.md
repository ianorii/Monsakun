# Monsakun — Project Architecture, Pipeline & Technical Guide

**Monsakun** is a full-stack educational web application for elementary mathematics word-problem learning (*soal cerita matematika*). Students construct mathematical story problems by arranging **3 story cards** in logical sequence (initial state → change/action → question/result) to match an equation, while the backend diagnoses misconceptions, tracks mastery, and powers teacher analytics and weekly leaderboards.

---

## 1. System Pipeline (End-to-End Flow)

### A. Build & Development Pipeline

```text
client/src/**/*.{js,jsx} ──┐
client/index.html         ──┼──► Vite 6 + @vitejs/plugin-react ──► dist/index.html
client/src/index.css      ──┤    + PostCSS + Tailwind CSS 3         dist/assets/*.js, *.css
public/images/*           ──┘                                       dist/images/*
```

1. **Development Mode (`npm run dev` + `npm run dev:server`):**
   - **Backend** runs Express on `http://localhost:3000`.
   - **Frontend** runs Vite dev server on `http://localhost:5173` (configured in `vite.config.mjs` with `root: 'client'` and `publicDir: '../public'`).
   - Vite proxies all `/api/*` requests to `http://localhost:3000` while serving `public/images/*` and hot-reloaded React modules directly.
2. **Production Mode (`npm run build` → `npm start`):**
   - `vite build` bundles the React SPA, compiles Tailwind CSS (scanning `client/index.html`, `client/src/**/*.{js,jsx}`, and `server/business/services/pack.service.js`), and copies `public/images/` into `dist/`.
   - `node server/server.js` runs a **single Express server** that serves the REST API (`/api/*`), static assets (`/assets/*`, `/images/*`), and the built SPA (`dist/index.html`) with server-side RBAC and initial state hydration.

### B. Runtime HTTP Request Pipeline

Every HTTP request entering `server/app.js` flows through the following pipeline:

```text
HTTP Request
   │
   ▼
1. express.json({ limit: '3mb' })          # Parse JSON payloads (including base64 avatar uploads)
   │
   ▼
2. attachSession(authService)              # Read `monsakun_sid` cookie → resolve SQLite session (or guest)
   │
   ├──► /api/* ──────────────────────────► 3a. API Router (server/presentation/routes/api.routes.js)
   │                                            └─► Controllers ─► Business Services ─► Repositories ─► SQLite
   │
   ├──► /assets/* or /images/* ──────────► 3b. Static file middleware (`dist/assets` or `public/images`)
   │
   └──► Page Routes (/, /siswa, /guru…) ─► 3c. enforceHtmlPageRBAC (server-side role guard & redirects)
                                                └─► serveHtmlWithState
                                                     └─► Injects `window.__MONSAKUN_STATE__` into `dist/index.html`
                                                          └─► React SPA boots in browser with zero-flicker state
```

### C. Puzzle Evaluation & Misconception Pipeline

When a student submits 3 cards to `POST /api/packs/:id/attempt`, `PuzzleService.evaluateAttempt()` executes:

1. **Validation:** Ensures 3 non-empty card IDs are provided and the target story pack exists.
2. **Correctness Check:** Compares `slotCardIds` against `pack.correctOrder` (`[c1, c2, c3]`).
3. **Scoring (if correct):**
   - Demo/guest or teacher preview attempts return feedback without modifying student points.
   - Logged-in student attempts run inside an **atomic SQLite transaction** (`db.transaction(...)`):
     - First-time solve awards `100` pts (1st try), `70` pts (2nd try), or `40` pts (3+ tries).
     - Re-solving an already solved pack awards `0` extra points.
     - Updates `students`, `student_pack_stats`, and `attempt_history`.
4. **Misconception Diagnosis (if incorrect):**
   - Inspects each slot for decoy cards (`d1` → `direction` misconception; other decoys → `character` misconception) or wrong card placement (`order` misconception).
   - Returns targeted pedagogical feedback and increments misconception counters for the teacher dashboard.
5. **Disk Persistence:** `MonsakunDatabase` exports the updated SQLite binary and writes it atomically (`monsakun.db-tmp` → rename to `monsakun.db`).

---

## 2. Tech Stack & Why Each Tool Was Chosen

| Layer | Technology / Package | Version | Reason for Choosing It |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | **React + React DOM** | `^19.3.1` | Declarative component model well-suited for interactive puzzle slots, teacher authoring workbenches, and multi-view dashboards backed by a shared `MonsakunContext`. |
| **Client Routing** | **React Router (`react-router-dom`)** | `^7.18.7` | Clean SPA navigation across student, teacher, and public routes while preserving backward-compatible paths (e.g., `/siswa` and `/siswa-home/BerandaSiswa.html`). |
| **Styling** | **Tailwind CSS + `@tailwindcss/forms`** | `^3.4.19` / `^0.5.11` | Enables consistent design tokens (`ink`, `paper`, `lemon`, `lima`, `jeruk`, `ceri`, `beri`, `kola`, custom typography & spacing) shared across components and backend-generated equation snippets (`pack.service.js`). |
| **Build Tool** | **Vite + `@vitejs/plugin-react`** | `^6.4.6` / `^4.7.0` | Fast HMR in development, zero-config ESM bundling, native CSS/PostCSS pipeline, and simple proxy configuration (`/api` → Express) with output directly to `dist/`. |
| **Backend Runtime & API** | **Node.js + Express** | Express `^5.1.0` | Lightweight, unopinionated HTTP framework ideal for implementing a clean **3-Layered Architecture** (Presentation → Business Logic → Data Access) and serving both REST endpoints and the built React SPA from one server. |
| **Database** | **SQLite via `sql.js`** | `^1.13.0` | Pure WebAssembly SQLite with **zero native C++ build dependencies** (`node-gyp` is not required), making local setup and cross-platform execution (Linux/Windows/macOS) effortless while still supporting transactions, foreign keys, and schema migrations. |
| **Security & Auth** | **Node `node:crypto`** | Built-in | Standard-library `scryptSync` + `timingSafeEqual` password hashing and cryptographic session IDs stored in `HttpOnly; SameSite=Lax` cookies—no external auth dependencies needed. |
| **Testing** | **`node:test` + `node:assert/strict`** | Built-in | Zero-dependency test runner built into Node.js for fast, self-contained integration tests using in-memory SQLite (`:memory:`). |

---

## 3. Architecture & Directory Structure

The backend follows a strict **3-Layered Architecture**, cleanly separated from the React frontend, runtime assets, and static design mockups:

```text
Monsakun/
├── client/                         # Frontend (React + Vite + Tailwind)
│   ├── index.html                  # SPA HTML entry point
│   └── src/
│       ├── main.jsx                # React root mount
│       ├── App.jsx                 # Route definitions & role guards
│       ├── index.css               # Tailwind layers & custom sticker/hero styles
│       ├── context/                # MonsakunContext (state, API client, helpers)
│       ├── components/             # Shared UI (ProtectedRoute, TeacherLayout, StudentAvatar)
│       └── pages/                  # 12 page views (Landing, Login, Student, Teacher)
│
├── public/                         # Runtime static assets served at `/`
│   └── images/                     # Character mascot PNG/JPG assets
│
├── server/                         # Backend (Node.js + Express, 3-Layered Architecture)
│   ├── server.js                   # Process entry point (reads PORT & MONSAKUN_DB_PATH)
│   ├── app.js                      # Composition root wiring all 3 layers & Express middleware
│   ├── presentation/               # Layer 1: Presentation
│   │   ├── routes/api.routes.js    # REST endpoint mappings
│   │   ├── controllers/            # HTTP request/response handlers & SSR state hydration
│   │   └── middleware/             # Cookie sessions, RBAC guard, central error handler
│   ├── business/                   # Layer 2: Business Logic
│   │   ├── errors.js               # Typed domain errors (Validation, Auth, Forbidden, NotFound)
│   │   └── services/               # Auth, State, Student, Pack, Puzzle, Leaderboard services
│   └── data/                       # Layer 3: Data Access
│       ├── database.js             # sql.js lifecycle, schema DDL, migrations, atomic persist
│       ├── seed.js                 # Initial classes, teacher, students, packs, password hashing
│       └── repositories/           # SQL queries for classes, teachers, students, packs, sessions, meta
│
├── data/                           # Runtime database storage (gitignored)
│   └── monsakun.db                 # Persisted SQLite database file
│
├── design-mockups/                 # Isolated standalone static HTML prototypes
│   ├── index.html
│   ├── monsakun-store.js           # Legacy client-side localStorage demo store
│   ├── images/                     # Local asset copy so mockups open standalone
│   └── <page-folders>/             # 11 standalone HTML prototype folders
│
├── tests/
│   └── three-layer.test.js         # Automated 3-layer & DB migration test suite
│
├── dist/                           # Vite production build output (gitignored)
├── package.json                    # Scripts & dependencies
├── vite.config.mjs                 # Vite config (root: client, publicDir: ../public, outDir: ../dist)
├── tailwind.config.cjs             # Tailwind design tokens & content paths
└── postcss.config.cjs              # PostCSS plugins (tailwindcss, autoprefixer)
```

---

## 4. How to Run the Project

### Prerequisites
- **Node.js** (v18+ recommended for built-in `node:test` and `fetch`) and **npm**.

### 1. Install Dependencies
```bash
npm install
```

### 2. Run in Production-Like Mode (Single Server)
Build the React frontend into `dist/` and start the Express server:
```bash
npm run build
npm start
```
Open **`http://localhost:3000`** in your browser.
- Express serves the React SPA, `/images/*`, `/assets/*`, and `/api/*` together.
- On first startup, `data/monsakun.db` is automatically created and seeded.

### 3. Run in Development Mode (Hot Reload)
Run the backend and Vite dev server in two terminals:

**Terminal 1 — Backend API & SQLite (`:3000`):**
```bash
npm run dev:server
```

**Terminal 2 — Vite React Dev Server (`:5173`):**
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser. Vite proxies `/api/*` calls to `http://localhost:3000`.

### 4. Run Automated Tests
```bash
npm test
```
Executes `node tests/three-layer.test.js` using an in-memory SQLite database (`:memory:`), verifying:
- Layer 3 seeding & repository hydration
- Layer 2 puzzle evaluation & misconception diagnostics
- Layer 1 HTTP RBAC redirects & source-file leak protection (`/src/*`, `/server/*` → `404`)
- Full-stack student & teacher flows (register, login, join class, approve, author/delete packs, solve puzzles, avatar upload)
- Legacy SQLite database schema migration

---

## 5. Configuration & Seeded Demo Accounts

### Environment Variables
| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP port for Express (`server/server.js`) |
| `MONSAKUN_DB_PATH` | `data/monsakun.db` | Path to SQLite binary file (supports `:memory:` for ephemeral runs/tests) |

### Seeded Accounts (`server/data/seed.js`)
- **Teacher:** `ratna.sari@sdnmenteng03.sch.id` / Password: `monsakun2026`
- **Sample Students:** e.g. username `siti`, `raka`, `nadia`, `dimas`, `ayu`, `bima`, `fajar` / Password (PIN): `1234`
- **Seeded Class Codes:** `MONSA-2A` (Kelas 2A), `MONSA-2B` (Kelas 2B), `MONSA-3A` (Kelas 3A)

---

## 6. Key Routes & API Endpoints

### Frontend Routes (`client/src/App.jsx`)
- `/` (or `/index.html`): Landing page with interactive color stage switcher
- `/masuk` (or `/login/Masuk.html`): Student/Teacher login, registration, and guest demo entry
- `/siswa` (or `/siswa-home/BerandaSiswa.html`): Student home & class joining
- `/susun-cerita` (or `/story-puzzle/StoryPuzzle.html`): Interactive 3-slot story puzzle workspace (`?demo=1` supported)
- `/peringkat-siswa` (or `/peringkat-siswa/PeringkatSiswa.html`): Student leaderboard
- `/profil` (or `/profil-siswa/GantiFotoProfil.html`): Avatar customization (initials, presets, or image upload)
- `/guru`, `/guru/dasbor`, `/guru/siswa`, `/guru/detail-siswa`, `/guru/susun-soal`, `/guru/peringkat`: Teacher portal (home, analytics dashboard, student roster & approvals, student diagnostics, pack authoring, leaderboard)

### REST API (`server/presentation/routes/api.routes.js`)
- **Bootstrap:** `GET /api/state`, `GET /api/bootstrap.js`
- **Auth & Session:** `GET /api/auth/session`, `POST /api/auth/login-student`, `POST /api/auth/register-student`, `POST /api/auth/login-teacher`, `POST /api/auth/register-teacher`, `POST /api/auth/demo`, `POST /api/auth/logout`, `PUT /api/auth/class`
- **Students:** `GET /api/students`, `POST /api/students`, `POST /api/students/join-class`, `PATCH /api/students/:id/status`, `PUT /api/students/:id/note`, `PUT /api/students/:id/avatar`
- **Packs & Puzzles:** `GET /api/packs`, `POST /api/packs`, `PUT /api/packs/:id`, `DELETE /api/packs/:id`, `POST /api/packs/:id/attempt`
- **Leaderboard:** `GET /api/leaderboard`

