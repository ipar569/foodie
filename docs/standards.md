# Standards (digest)

The rules that matter day to day, copied from project-foundation
(`https://github.com/ipar569/project-foundation@171f1ba`). The full standards and stack playbooks live there.
Rigour level: **Personal** until real customers and ad revenue, then Commercial.

## Git and review

1. `main` is protected and always deployable; one short branch per issue (`<type>/<issue>-<name>`, merged
   within ~2 days, updated from `main` daily). No `develop` or environment branches; unfinished work
   goes behind a feature flag. Store apps cut `release/X.Y` branches; fixes land on `main` first, then
   are cherry-picked.
2. Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`); squash-merge PRs.
3. Every change goes through a PR under ~400 lines, linked to its issue, with how it was tested.
4. CI (build, lint, tests) must pass before merge; run `/code-review` before asking for human review.
5. Review order: solves the issue → design → correctness → security → tests → readability → nits.

### Code review step

Before any PR is merged:

| Check | How | Blocks merge? |
|---|---|---|
| Build, lint, typecheck, tests | CI job `build-test` | yes (required status check) |
| Secret scan | CI job `gitleaks` | yes (required status check) |
| AI review | `/code-review` in Claude Code on the PR | yes: fix real findings, or answer them in the PR |
| Dependency updates | Dependabot PRs, weekly | review and merge like any PR |

## Testing

6. New logic gets tests; a bug fix gets a test that fails without the fix.
7. Backend integration tests use the same database engine as production
   (Testcontainers or the BaaS local stack). Frontend tests mock the API with MSW;
   real-backend coverage comes from Playwright E2E.
8. No real customer data in fixtures; flaky tests are fixed or quarantined within a week.

## Security

9. No secrets in code, logs or fixtures; `.env` is gitignored and `.env.example` is current.
10. Validate input at the boundary; authorise every endpoint and every row.
11. Supabase publishable keys and Firebase web config are public: Row Level Security
    or Security Rules must be on for every table or collection. Secret/service keys stay server-side.
12. Check licence and maintenance before adding a dependency.

## Delivery

13. Deploy from CI, never from a laptop; every deploy can be rolled back.
14. Migrations run in the pipeline and stay compatible with the previous version.
15. Before real customers: commercial-use tier, nothing that sleeps or expires,
    tested backup restore, budget alerts, error and uptime alerts, custom domain.
