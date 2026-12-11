# CourtSide · Pickleball League Manager

A responsive club director workspace built with React 19, TypeScript, Vite, Tailwind CSS 4, and Lucide. All data stays in the current browser through a versioned localStorage repository.

## Run locally

Use Node.js 22.12+ (Node 24 recommended) and npm.

```sh
npm install
npm run dev
```

Open the Vite URL (port 3000). A first visit seeds two active leagues, 20 members, two generated rounds, two completed matches, and three announcements. Demo dates are relative to the first visit. The sidebar reset action asks for confirmation before replacing all local data.

```sh
npm test           # Vitest + React Testing Library
npm run lint       # ESLint
npm run build      # strict TypeScript + production bundle in dist/
npm run preview    # serve the production bundle
npm run format:check
```

## Browser verification

```sh
npx playwright install chromium
npm run test:e2e
```

Playwright starts Vite automatically. It uses `/usr/bin/chromium` when available, otherwise the Playwright-managed browser. Set `CHROMIUM_PATH` to override. Tests exercise all six views at desktop (1440), tablet (768), and phone (390) widths and verify score entry, substitute swapping, CSV import, generation, and reload persistence.

## Features

- **Dashboard:** club-wide KPIs, current-week scheduled match count (Monday–Sunday), completion rate, league-specific upcoming matches and noticeboard, four quick actions.
- **Leagues:** create/edit/archive/restore, switch leagues, rating tier, court count, singles/rotating/fixed doubles, single games to 11/15 or best of three to 11, optional win by two.
- **Roster:** contact details, numeric ratings, availability, multiple league assignments, search and filters, validated CSV import and export.
- **Schedule:** round and court groups, explicit byes, balanced rotating partnerships, fixed teams, substitute swapping for unplayed matches, score entry and corrections.
- **Standings:** individual rankings for singles/rotating partners and team rankings for fixed doubles, ordered by win percentage, point differential, points scored, then name. Download standings or match results CSV.
- **Announcements:** create/edit/delete, pin/unpin, categories, timestamps, club-wide or league-specific audiences.

## Architecture

```text
src/
  App.tsx                   Workspace composition, navigation and workflow state
  components/Forms.tsx      Accessible editor and scoring forms
  components/Modal.tsx      Native dialog with focus trapping and Escape support
  types.ts                  Domain model
  services/
    storage.ts              ClubRepository interface + schema-validated localStorage implementation
    scheduling.ts           Pure round planning, court allocation, bye rotation
    standings.ts            Pure ranking and aggregation
    scores.ts               Single-game / series validation
    csv.ts                  Quoted CSV parsing, validation and spreadsheet-safe exports
    seed.ts                 Repeatable fresh demo fixture
  test/                     Testing Library setup
```

UI writes go through `ClubRepository.save`; storage failures are surfaced and leave the current data unchanged. Invalid stored data is preserved, with recovery export and explicit reset. Other-tab storage events refresh the UI. Replace the repository implementation with an async API adapter and loading states when introducing a backend; scheduling, scoring and rankings remain independent of persistence.

### Scheduling policy

Each generation creates one round. Active assigned players are prioritized by fewest scheduled appearances and prior byes; deterministic rotation breaks ties. Each person plays at most once per round. Excess players sit out, including when courts are limited. For rotating doubles the generator compares all three partnerships in each four-player group, strongly penalizing repeated partners, then repeated opponents and rating imbalance. Singles and fixed teams prefer opponents they have played least. This is an incremental balancing heuristic, not a complete season round-robin optimizer or guarantee of globally unique pairings.

For fixed doubles, assign active players to the league, edit its settings and pair every active player exactly once. An odd number of complete teams produces a team bye. Incomplete or duplicate teams block generation with a useful message. Fixed team results retain their original team identity when a substitute plays.

Scoring and format are locked after any round exists; create a new league to use new rules. Courts, league name, rating tier and team pairings remain editable. Archived leagues retain their history and cannot generate rounds or edit scores. Removing a player with an unplayed match requires swapping them out first. Historical individual results remain with the label “Former member” after removal; use Inactive to preserve the name.

Score validation requires the target to be reached and the match to end at the first winning point. Best of three requires exactly two game wins, with no extra game after a 2–0 result. A substitute must be active/on a bye in the league or marked Sub in the club, and cannot already be assigned in the same round or at the exact same start time. Directors should avoid overlapping round times; match duration and court reservations across leagues are not modeled.

### CSV format

UTF-8 with a header row:

```csv
name,email,phone,rating,status,leagues
Alex Morgan,alex@example.com,555-0101,3.5,Active,Sunset Social League
"Chen, Jamie",jamie@example.com,,4.1,Sub,"Sunset Social League;Premier Singles"
```

`name` is required. Defaults are rating 3.0 and Active. Rating must be 1–8; status must be Active, Sub, or Inactive. `leagues` accepts exact league names or IDs separated by semicolons. Import validates the entire file before adding members; it does not deduplicate or update existing members. Exports escape spreadsheet formula prefixes. No roster data is sent to a server.

## Deployment and data boundaries

Deploy `dist/` to any static host after `npm run build`. No environment variables are required. For a hosted development preview, set `COURTSIDE_PREVIEW_HOST` to the exact permitted hostname before running Vite. This is the requested local-first architecture: it has no authentication, shared database, cross-device sync, or server backups. Browser data is origin-specific and can be cleared by browser settings; export important rosters and results. Use a backend with authentication, authorization and backups before relying on it as a multi-user club system. Do not place secrets in Vite environment variables.

GitHub Actions runs install, tests, lint, build and browser workflows on pushes and pull requests.
