# Taxxed

**Your money. Your rules. Your control.**

Taxxed is an offline-first personal finance PWA starter built with React, TypeScript, Vite, Tailwind CSS, Dexie (IndexedDB), Supabase and Recharts.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

The dashboard starter works without Supabase credentials. Local transaction persistence uses IndexedDB in the browser.

## Supabase setup

1. Create a project at https://supabase.com.
2. In Project Settings → API, copy the Project URL and anon/public key.
3. Put them in `.env` using the names in `.env.example`.
4. Apply SQL migrations in `supabase/migrations` using the Supabase SQL Editor.

Never put a Supabase service-role key in frontend environment variables. The anon/public key is intended for browser use only when Row Level Security is correctly configured.

## Current starter functionality

- Responsive dashboard shell and navigation.
- Example income/expense chart and budget progress.
- Add expense form stored locally in IndexedDB.
- Online/offline status indicator.
- PWA service-worker setup for app-shell caching.
- Supabase client placeholder.

## Sanity-check notes

- Dashboard totals are calculated from all locally stored transactions; only the eight newest are shown in the recent-activity list.
- The date in the dashboard header is generated from the device clock.
- The PWA manifest includes 192px and 512px PNG icons.
- The starter SQL enables Row Level Security on the initial user-owned tables.
- The sample income/expense chart is clearly labelled illustrative and is not real user data.

## Important limitations

This is a development starter, not a finished financial product. Cloud sync, authentication screens, full accounting rules, lending/borrowing workflows, notification delivery, backup/restore and production security testing still need implementation. Browser storage can be cleared by the user or browser; export/backup must be implemented before relying on it for important records. Local IndexedDB is not currently encrypted or separated by authenticated user. Do not use this starter for real or shared-device financial records until authentication-aware local partitioning, logout cleanup, cloud sync, and security testing are implemented.

## Build

```bash
npm run build
npm run preview
```
