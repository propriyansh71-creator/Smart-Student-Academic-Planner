Termdesk
A student academic planner for organizing coursework, assignments, exams, daily study schedules, and calendar sync in one place.

Features
Overview Dashboard: Live summary of deadlines due within 7 days, next exam countdown, daily study hours vs. goal, completion rate, smart priority queue, and today's study plan.

Smart Priority Sorting: Ranks active tasks (0–100) using a transparent formula combining due-date urgency, task type and grade weight, and estimated remaining effort. Sort by Smart priority, Due date, Grade weight, Estimated effort, or Course, or override priority manually per task.

Tasks & Deadlines Ledger: Search, filter by type (Active, Assignments, Exams, Projects, Reading, Completed, All) and course, manage subtasks/checklists, track time logged, and edit items in a slide-over drawer.

Exams & Prep: Live countdowns for upcoming exams, room/location notes, grade weight, preparation checklists synced to subtasks, and one-click prep session scheduling.

Study Schedule: Switch between Week Grid, Day Plan, and Month Calendar views. Click any time slot to schedule study blocks, view deadlines alongside sessions, and overlay live Google Calendar events when connected.

Focus Timer: Built-in Pomodoro and deep-work timer (25 min, 50 min, 5 min) that logs completed minutes directly to the linked task.

Google Calendar Sync: Sign in with Google (Firebase Auth popup, in-memory access token only) to view upcoming events, import selected events into Termdesk, overlay them on the weekly schedule, and push, update, or remove deadlines and study blocks with confirmation before every change.

Standard .ics Export & Import: Export your full schedule, deadlines, exams, study blocks, or a single course as an RFC 5545 .ics file with reminders (works with Google Calendar, Apple Calendar, and Outlook). Import .ics feeds from Canvas, Blackboard, or other calendars with a preview before adding.

Course Management & Data Backup: Add or remove courses, adjust semester name and daily study goal, export/restore JSON backups, and switch between light and dark themes.

Default Subjects
Preloaded with sample tasks, exams, and study blocks across:

AI — Artificial Intelligence

MATHS — Mathematics

JAVA — Java Programming

MMBA — Micro MBA

EVS — Environmental Studies

YOGA — Yoga & Wellness

Tech Stack
Frontend: React 19, TypeScript, Vite 8

Styling: Tailwind CSS 4 (Bricolage Grotesque, DM Sans, JetBrains Mono)

Icons: Lucide React

Calendar Integration: Firebase Authentication (GoogleAuthProvider) + Google Calendar REST API v3 (https://www.googleapis.com/auth/calendar.events)

Local Persistence: Browser localStorage (termdesk_planner_v2 and termdesk_theme_v1)

Getting Started

Prerequisites
Node.js 20+

npm

Installation & Local Development
Bash
npm install
npm run dev
The dev server starts on port 3000.

Scripts
Command	Description
npm run dev	Start the Vite development server
npm run build	Build the production bundle into dist/
npm run preview	Preview the production build locally
npm run lint	Run TypeScript type-checking (tsc --noEmit)
npm run clean	Remove build artifacts
Google Calendar Configuration & Privacy
Google Calendar sign-in uses client-side Firebase Authentication configured in firebase-applet-config.json.

Only the https://www.googleapis.com/auth/calendar.events scope is requested.

Access tokens are cached strictly in memory during the active session and are never saved to localStorage or sessionStorage.

No Google OAuth client secrets are used or stored in the repository.

Every action that creates, updates, or deletes an event in Google Calendar asks for explicit confirmation first.

All planner data (courses, tasks, subtasks, study blocks, and preferences) is stored locally in the browser and can be backed up or restored as JSON from the Calendar Sync tab.

Project Structure
Text
src/
├── components/
│   ├── CalendarSyncView.tsx   # Live Google Calendar sync, .ics import/export, courses, backups
│   ├── ConfirmModal.tsx       # Custom accessible confirmation dialog
│   ├── ExamsView.tsx          # Exam countdowns and prep checklists
│   ├── FocusTimer.tsx         # Pomodoro / deep-work timer dock
│   ├── GoogleSignInButton.tsx # Official-style Google sign-in button
│   ├── OverviewView.tsx       # Summary metrics, priority queue, today's plan
│   ├── ScheduleView.tsx       # Week, Day, and Month calendar views
│   ├── Sidebar.tsx            # Navigation rail, course filters, theme toggle
│   ├── StudyBlockModal.tsx    # Create/edit study blocks
│   ├── TaskDrawer.tsx         # Task editor, priority breakdown, calendar actions
│   ├── TasksView.tsx          # Searchable, sortable academic task ledger
│   └── Toast.tsx              # Transient feedback notifications
├── data/
│   └── seed.ts                # Initial sample semester data
├── hooks/
│   └── usePlanner.ts          # Planner state and localStorage persistence
├── lib/
│   ├── googleAuth.ts          # Firebase Auth Google sign-in & in-memory token helper
│   └── googleCalendar.ts      # Google Calendar API v3 client
├── types/
│   └── planner.ts             # Shared TypeScript interfaces
├── utils/
│   ├── dates.ts               # Local date, countdown, and calendar helpers
│   ├── ics.ts                 # RFC 5545 .ics export, parser, and template URL builder
│   └── priority.ts            # Smart priority scoring and sorting logic
├── App.tsx                    # Root layout and state orchestration
├── index.css                  # Tailwind CSS v4 config and typography tokens
└── main.tsx                   # App entry point
License
Apache-2.0
