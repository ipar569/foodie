<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Working on foodie

<!-- Rules and commands for AI assistants and new contributors. Keep it short and current. -->

Dish-first food rankings: find the best places for a dish, a category or an area. Launching in New Zealand, built to grow to other countries.

Stack: Next.js + Drizzle + Postgres/PostGIS (decision recorded in `docs/adr/0001-stack.md`).
Standards: follow [docs/standards.md](docs/standards.md) (a digest of the
project-foundation standards) unless an ADR here says otherwise.
Foundation: `https://github.com/ipar569/project-foundation@171f1ba`. To pick up later template changes, diff the
foundation's `templates/` between that commit and its latest.
Product plan and open decisions: [docs/PLAN.md](docs/PLAN.md), [docs/DECISIONS.md](docs/DECISIONS.md).

## Commands

Run from the repo root (npm, Node version in `.nvmrc`):

```
cp .env.example .env.local  # then fill in values; never commit secrets
npm ci                      # install
docker compose up -d        # local Postgres + PostGIS
npm run db:migrate          # apply migrations
npm run osm:fetch           # fetch OpenStreetMap data (cached in data/); add -- wellington for another city
npm run db:seed             # load it into the database (same city argument)
npm run fsq:import -- <city> # fill gaps from a Foursquare OS Places export (--sql prints the export query)
npm run scores:compute      # recompute place and dish scores (re-runnable)
npm run lists:check         # check content/lists picks exist in the database
npm run dev                 # run the app
npm run lint                # lint
npm run typecheck           # types
npm test                    # unit tests (Vitest)
npm run test:int            # integration tests (needs docker compose up; uses foodie_test)
npm run test:e2e            # E2E tests (Playwright; needs docker compose up; uses foodie_e2e)
npm run build               # production build
```

## Structure and boundaries

- `src/app/`: routes (App Router). Pages read through `src/lib/queries`, never raw SQL in components.
- `src/lib/`: ranking, OSM import and query code; plain TypeScript, unit tested next to the code.
- `content/lists/`: editorial lists (reviewed JSON, bundled at build time; see its README).
- `src/proxy.ts`: 308s for old URLs and real 404s for unknown countries and cities, from static config only (logic in `src/lib/routing.ts`).
- `src/config/`: launch countries and cities; home page widgets per city (`home.ts`). `src/components/AdSlot.tsx` is the only way to place an ad.
- `src/db/`: Drizzle schema; `drizzle/` holds generated migrations (never edit by hand).
- `scripts/`: one-off data jobs (fetch, seed).
- `test/integration/`: integration test setup and fixture; tests sit next to the code as `*.int.test.ts`.
- `e2e/`: Playwright tests (`*.spec.ts`) against a production build on the same fixture.
- Design tokens (colours, type scale, layout): [docs/design.md](docs/design.md). Use the token names, not raw palette shades.
- `docs/adr/`: decisions; add one for any hard-to-reverse choice.

## Rules

- Every change goes through a PR to `main`; CI must pass.
- New logic has tests; bug fixes include a test that fails without the fix.
- Integration tests use a real database (Testcontainers or the local BaaS stack), never production.
- No secrets in code, logs or test fixtures; use `.env` (gitignored) and keep `.env.example` current.
- Don't add dependencies without checking licence and maintenance.
- Report the exact commands run and their results; never claim unverified behaviour works.
- Deploying to production, running production migrations and publishing to stores need the owner's explicit approval.

## Review and merge (every PR)

1. Branch `<type>/<issue>-<name>`, Conventional Commit messages.
2. Open the PR with the template filled in.
3. Wait for CI: `build-test` and `gitleaks` must pass.
4. Run `/code-review` on the PR. Fix real findings in the same PR, or reply why not.
5. Squash-merge into `main` and delete the branch.
