
# TALENTFLOW – A Mini Hiring Platform (Front‑End Only)

This is a React (Vite) app that implements the technical assignment: jobs, candidates, and assessments — using **MirageJS** for a fake REST API and **Dexie (IndexedDB)** for local persistence.

## Features

### Jobs
- Paginated/filterable jobs list with deep link `/jobs/:jobId`
- Create/Edit jobs (validation: required title and unique slug)
- Archive/Unarchive
- Drag‑and‑drop reorder with **optimistic update** and **rollback on simulated failure**

### Candidates
- Virtualized list for 1000+ seeded candidates (search by name/email, filter by stage)
- Kanban board to move candidates between stages (drag‑and‑drop, optimistic with rollback)
- Candidate profile at `/candidates/:id` with timeline and **notes with @mentions suggestions**

### Assessments
- Per‑job assessment builder: sections and questions (short/long text, single/multi choice, number, file stub)
- Live preview that renders a fillable form with validation (required, range) and **conditional visibility**
- Save assessment schema and submit responses (both persisted locally in IndexedDB)

### Data & API
- Mirage endpoints per spec (GET/POST/PATCH, etc) with artificial latency (200‑1200ms) and write error rate (5–15% depending on route)
- All writes **also** persist to IndexedDB via Mirage route handlers
- On first run, app seeds: 25 jobs, 1000 candidates, timelines, and 3 assessments
- On refresh, state is restored from IndexedDB

## Run Locally

```bash
npm i
npm run dev
```

Open the local URL printed in your terminal.

## Tech Choices

- **Vite + React 18**
- **MirageJS** as the server‑like API
- **Dexie** for IndexedDB persistence
- **@hello-pangea/dnd** for drag and drop
- **react-window** for virtualization
- **react-router** for routes and deep links
- Minimal CSS (no Tailwind) for speed of delivery

## Folder Structure

```
talentflow/
  public/
  src/
    api/mirage.js       # Fake REST + writes to Dexie
    db.js               # Dexie schema
    App.jsx
    main.jsx
    routes/
      Jobs.jsx
      Candidates.jsx
      CandidateProfile.jsx
      Assessments.jsx
  package.json
  vite.config.js
  index.html
  README.md
```

## Notes & Constraints

- This is a single‑page app with mocked network calls. There is no real backend.
- The "file upload" question type stores a placeholder token (no actual file persistence).
- Error handling is shown via alerts for brevity.
- Slug uniqueness is enforced in the Mirage POST /jobs route.
- Reorder uses `order` fields and adjusts neighbors; failure triggers rollback.

## Deployment
You can deploy the built site to any static host (e.g., Netlify, Vercel, GitHub Pages).

```bash
npm run build
# then deploy the dist/ folder
```

## License
MIT
