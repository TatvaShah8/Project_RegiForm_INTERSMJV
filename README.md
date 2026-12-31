# Inter-SMJV Youth Festival 2026 — Full-Stack Tournament, Registration & Operations Platform

A production-grade, full-stack event management platform built for the **Inter-SMJV Youth Festival 2026** (Vadodara, 24–26 December 2026). The system powers public tournament discovery, multi-step participant registration with QR digital ID passes, real-time multi-sport live scoring, YouTube Live ceremony/match broadcasting, and high-speed QR scanning dashboards for gate entry, cultural programs, food counters, and transport logistics.

---

## Key Features & Modules

### 1. Public Tournament & Live Broadcast Portal
- **Home, Fixtures & Standings (`/`, `/schedule/boys`, `/schedule/girls`, `/standings`, `/sports`, `/venues`, `/rules`):** Responsive Boys & Girls match schedules across 3 tournament days, group distributions, sport rulebooks, and live standings.
- **Match Pages & Live Ceremonies (`/inauguration`, `/closing`, `/[division]/[sport]/[match]`):** Dynamic match center pages with embedded YouTube Live streams, real-time status (`Upcoming` / `Live` / `Completed`), and WhatsApp/link sharing.

### 2. Registration System & Digital QR ID Passes
- **Verified Registration Flows (`/register`, `/register/edit`, `/register/edit-cultural`):** Multi-step onboarding backed by Firebase Authentication (Email/Password verification & Google Sign-In), Zod validation, and branch/gender-scoped sport selection rules.
- **Digital ID Pass (`/pass/[id]`):** Scannable QR pass displaying participant photo, GR number, branch, division, blood group, kit size, registered sports, print/save support, and role-aware quick-access portal pills for authorized staff.

### 3. Real-Time Multi-Sport Scoring Engine & Printable Sheets
- **OTP-Gated Scorer Portal (`/sc-9f3a-7b2e-match-scorer-48kP6`):** Protected by per-match 6-digit OTPs (`verifyMatchAccessCode`) and QR player pass verification before match start.
- **Sport-Specific Rule Engines:** Custom scoring workflows for **Cricket** (automatic strike rotation, over/bowler tracking, extras & undo), **Football** (substitutions, goal-scorer attribution, post-match awards), **Chess** (per-board timers), **Carrom** (9-set Singles/Doubles/Singles + loser coins), **Table Tennis / Badminton / Pickleball** (toss, court/serve sync & 1S+1D participation rules), **Volleyball**, **Throwball**, **Kho-Kho**, and **Tug of War**.
- **Printable A4 Scoring Sheets (`/sc-9f3a-7b2e-match-scorer-48kP6/sheets`):** Print-ready physical backup sheets formatted for A4 pages.

### 4. High-Speed QR Operations Dashboards
- **Flash Entry Gate Dashboard (`/en-4a9c-7f2e-entry-gate-5k8m`):** Built for crowd throughput using an in-memory preloaded roster (`GET /api/entry/roster`) with batch-signed Supabase portrait URLs, hardware-accelerated `BarcodeDetector` + downscaled `jsQR` continuous camera loop, USB/manual scanner support, and an instant **Photo + Name** confirmation dialog before logging to MongoDB (`entry_logs`).
- **Cultural Program Entry Scanner (`/cu-6b2e-9a4d-cultural-entry-7m3p`):** Strictly enforces `role === "cultural"` (client + server validation), displays participant photo and details in an **Accept / Reject** confirmation dialog, and records student name, branch, and IST entry timestamp (`cultural_entry_logs`).
- **Registration Desk, Food Counter & Logistics Dashboards (`/admin/registration-desk`, `/fd-5e8c-2a4f-food-counter-91mR4`, `/tr-7x4m-9k2p-logistics-83vN5`):** Dedicated operational portals for desk check-in, meal tracking, and bus/accommodation scanning.

### 5. Command Center & Role-Based Access Control
- **SMJV Command Center (`/ctrl-8d2f-4b9a-smjv-command-Z7qW3`):** Super Admin control plane for managing staff permissions (`admin_access` collection with division & sport scoping), viewing fixed Day 1/2/3 match OTPs, and updating live stream URLs for matches and ceremonies.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Language** | Next.js 16 (App Router), React 19, TypeScript 5 |
| **Styling & UI** | Tailwind CSS v4, Radix UI (`@radix-ui/*`), shadcn/ui patterns, Framer Motion, Lucide Icons, Recharts |
| **Authentication & Security** | Firebase Authentication (`firebase`), Firebase Admin SDK (`firebase-admin`) token verification, Zod (`zod`) schema validation |
| **Database & Storage** | MongoDB (`mongodb` Node.js driver with indexed collections), Supabase Storage (`@supabase/supabase-js`) for portrait photos & signed URLs |
| **QR & Media Processing** | Native `BarcodeDetector` API, `jsQR`, `qrcode`, `sharp`, `libphonenumber-js` |
| **State & Forms** | Zustand (`zustand`), React Hook Form (`react-hook-form`), `@hookform/resolvers` |

---

## Architecture & Engineering Highlights

- **Zero-Wait QR Lookup:** Entry and Cultural dashboards preload completed participant records and batch-signed photo URLs once (`createSignedUrls` in chunks), enabling sub-millisecond in-memory lookup during live camera scanning while persisting logs asynchronously.
- **Defense-in-Depth Authorization:** Every admin, scorer, logistics, and entry API route verifies Firebase ID tokens server-side via `firebase-admin`, enforces role/division/sport permissions against MongoDB `admin_access`, and validates payloads with `zod`.
- **Canonical Match Keys:** Unified schedule normalization (`buildMatchKey`) ensures consistent synchronization between public fixture pages, Command Center OTP tables, live stream embeds, and scorer portals.
- **Resilient Fallbacks:** Graceful fallback from database-stored schedules (`tournament_schedules`) to static tournament schedules (`src/data/new-ui/schedule.js`) and live server lookup fallback for newly submitted registrations not yet in client cache.

---

## Project Structure

```text
my-project/
├── scripts/                  # Operational & Day 1/Day 2 OTP generation scripts
├── src/
│   ├── app/
│   │   ├── api/              # REST API routes (registration, scoring, entry, cultural-entry, admin, etc.)
│   │   ├── [division]/       # Dynamic division/sport/match live pages
│   │   ├── admin/            # Registration desk, verification & support portals
│   │   ├── ctrl-.../         # Super Admin Command Center
│   │   ├── cu-.../           # Cultural Program Entry Scanner
│   │   ├── en-.../           # Flash Entry Gate Dashboard
│   │   ├── sc-.../           # OTP-gated Match Scorer Portal & A4 Sheets
│   │   ├── inauguration/     # Inauguration Ceremony Live page
│   │   └── closing/          # Closing Ceremony Live page
│   ├── components/           # Modular UI (new-ui, admin, entry, match, register, scanner, ui)
│   ├── data/                 # Official tournament schedules, teams & rules
│   ├── lib/                  # Server/client helpers (mongodb, supabase, firebase-admin, scoring, entry)
│   └── utils/                # Time/IST & formatting utilities
└── tests/                    # Automated tests
```

---

## Local Setup & Scripts

### Prerequisites
- Node.js `24.x`
- MongoDB Atlas cluster (or local MongoDB)
- Firebase project (Client Web Config + Admin Service Account)
- Supabase Storage bucket

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.local.example` to `.env.local` and fill in your credentials:
- **Firebase Client:** `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
- **Firebase Admin:** `GOOGLE_APPLICATION_CREDENTIALS` or `FIREBASE_SERVICE_ACCOUNT_JSON`, `ADMIN_FIREBASE_UIDS`
- **MongoDB:** `MONGODB_URI`, `MONGODB_DB`
- **Supabase:** `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_BUCKET`

### 3. Run Development Server & Checks
```bash
npm run dev              # Start Next.js dev server on port 3000
npm run build            # Build production bundle
npm run lint             # Run ESLint
npm test                 # Run Node test suite (tests/registration.test.cjs)
npm run check:services   # Verify external service connectivity
```

---

## Skills Demonstrated

- **Full-Stack Next.js & TypeScript Architecture:** Designing and shipping a large multi-portal web application with App Router, server/client separation (`server-only`), and strict type safety.
- **Real-Time Event & Scoring Logic:** Translating complex real-world tournament rulebooks across 10+ sports into deterministic state machines and APIs.
- **Performance Optimization:** Hardware-accelerated camera QR decoding (`BarcodeDetector` + `jsQR`), in-memory roster indexing, and batched cloud storage URL signing for high-traffic event gates.
- **Security & Access Control:** Firebase Auth + Admin SDK token verification, granular RBAC with division/sport scoping, and input validation with Zod.
- **Database & Cloud Integration:** Indexing and querying MongoDB collections alongside Supabase Storage and live YouTube broadcast embedding.
