# Roadmap

Guitar practice tracker: a multi-user app (open sign-up) for managing practice items, a weekly routine, and BPM progress over time. Each user sees only their own data.

## Stack

- **Language:** TypeScript throughout, npm workspaces (`client`, `server`, `shared`)
- **Client:** React, Vite, Tailwind, TanStack Query
- **Server:** Express, zod
- **Auth:** Better Auth (email + password), running inside the Express server with its tables in our database
- **Database:** Prisma — SQLite for development, Postgres in production
- **BPM model:** each item tracks a current and target BPM, with a `BpmLog` history

## Milestones

Each milestone is built and reviewed before the next one starts.

- [x] **1. Scaffold** — monorepo, tooling, client/server/shared packages
- [x] **2. Auth** — sign-up, login and logout
- [x] **3. Items CRUD** — create, edit, and delete practice items
- [x] **4. Weekly routine** — assign items to days of the week
- [x] **5. BPM updates + history chart** — log BPM changes and chart progress, with clean/shaky/struggled ratings and suggested next tempos
- [ ] **6. Tablature** — write tab per item in alphaTex; render it with alphaTab and play it back at the item's BPM
- [ ] **7. Practice Timer** — run a timer per practice item
- [ ] **8. Polish / PWA** — UX polish, installable PWA
- [ ] **9. Deploy** — move to Postgres and deploy
