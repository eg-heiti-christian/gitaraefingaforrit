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
- [x] **6. Today's session** — practise today's routine items: mark each done (saved per day) and log BPM from the same view
- [x] **7. Tablature** — write tab per item in alphaTex; render it with alphaTab and play it back at the item's BPM
- [x] **8. Practice Timer** — run a timer per practice item: count down planned minutes (or count up) on today's items, and save the time practised per day
- [x] **9. Tags** — tag practice items (e.g. "scales", "arpeggios", "sweep picking") and filter items by tag
- [x] **10. Polish / PWA** — UX polish, installable PWA
- [x] **11. Search** — search practice items: a search box that filters the items list by name, description and tags (works alongside the tag filter), and a type-to-filter item picker on the routine page in place of the plain dropdown
- [ ] **12. Deploy** — move to Postgres and deploy
