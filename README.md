# myplanner

![Stack](https://img.shields.io/badge/Frontend-Vanilla%20JS%20%7C%20HTML5%20%7C%20CSS3-1D1B17?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Vercel%20Serverless%20%7C%20Upstash%20Redis-0070F3?style=flat-square)
![Architecture](https://img.shields.io/badge/Architecture-Local--First%20%7C%20Zero--Dependency-4A7A43?style=flat-square)

**myplanner** is a minimalist, local-first weekly planner web application built without third-party frontend frameworks. Designed around task-and-day allocation rather than rigid hourly timeblocks, it helps break large projects into actionable daily subtasks while providing cross-device cloud sync and long-term consistency analytics.

**[Launch Live Web App](https://myplanner-minhhaidao.vercel.app/)** *(Works immediately offline via LocalStorage; optional account creation enables cloud sync)*

---

## Interface Preview

| Weekly Planning & Focus Workspace | 53-Week Activity Heatmap & Analytics |
| :---: | :---: |
| ![Weekly Planner View](assets/planner_view.png) | ![Stats and Heatmap View](assets/stats_view.png) |

---

## Key Features

* **Project-to-Day Task Allocation:** Organize work by subject or project, break tasks into day-specific subtasks across Monday–Sunday, and reorder items via drag-and-drop.
* **Distraction-Free Focus Mode:** Isolates today's scheduled subtasks into a single-column checklist view with real-time progress tracking.
* **Week Rollover & Archiving:** Ending a week automatically archives completed metrics and carries unfinished tasks forward to the following week.
* **Consistency Analytics (`#stats`):** Visualizes long-term execution with a 53-week GitHub-style activity heatmap, 50%+ completion streak counter, and weekday completion/distribution charts.
* **Integrated Study Audio Queue:** Includes a draggable, minimizable floating player powered by the YouTube IFrame API supporting single links, playlists, and persistent queues.
* **Adaptive Theme & Portable Backups:** Supports Light, Dark, and System themes alongside one-click JSON clipboard export/import.

---

## Technical Architecture & Security

* **Zero-Dependency Single-File Frontend (`index.html`):** Implements state management, hash-based routing (`#stats`, `#archive`), custom modal dialogs, drag-and-drop reordering, and responsive mobile layouts in pure HTML, CSS, and Vanilla JavaScript.
* **Local-First Synchronization:** Every edit writes immediately to `localStorage` for zero-latency UI updates, followed by a debounced (700 ms) background `PUT` sync and timestamp-based conflict resolution upon tab focus.
* **Serverless Backend & Cryptographic PIN Auth (`api/data.js`):**
  * Built as a Node.js Vercel Serverless Function backed by **Upstash Redis** over REST.
  * Secures user accounts (`username` + 6-digit PIN) using per-user random 16-byte salts with `crypto.scryptSync` and constant-time buffer verification (`crypto.timingSafeEqual`) to prevent timing attacks.
  * Enforces rate-limiting via Redis TTL keys, locking accounts for 15 minutes after 8 consecutive failed PIN attempts.

---

## Repository Structure

```text
myplanner/
├── api/
│   └── data.js          # Vercel serverless API for auth, rate-limiting, and Redis sync
├── assets/              # UI screenshots for documentation
└── index.html           # Complete single-file frontend (UI, state engine, YouTube queue)
