---
sidebar_position: 8
title: CI and deployment
---

# CI and deployment

**CI** (continuous integration) is a robot that runs every check on every push. **Deployment** is putting the built
site on the internet. Here, GitHub Actions does CI, and Cloudflare does deployment.

## CI: `.github/workflows/ci.yml`

It runs on every pull request, and again on `master` after each merge. If you push again to the same branch
while a run is still going, the old run is cancelled. Only the newest code matters.

There are two jobs, and they run side by side.

### Job 1: type check, tests and budgets

| Step | Command | Why |
| --- | --- | --- |
| Install | `bun install --frozen-lockfile` | Installs exactly what `bun.lock` lists. If `package.json` and the lockfile disagree, it fails instead of quietly changing versions |
| Type check | `bun run check` | `astro check` type-checks `.astro` and `.ts` files. It does not look inside `.svelte` files |
| Unit tests | `bun test tests/unit` | The fast rule tests, and that every name a `.svelte` file uses is declared |
| Build | `bun run build:site` | Builds the site into `dist/` as production does. Job 2 builds the docs |
| Build checks | `bun test tests/build` | HTML checks and the [size budgets](./testing.md#size-budgets) |
| Install Chromium | `bunx playwright install --with-deps chromium` | Playwright's own browser and the system libraries it needs |
| Browser tests | `bunx playwright test` | Every browser test except the screenshots |
| Upload report | only if something failed | The Playwright report and failure screenshots, kept 7 days, under the run's **Artifacts** |

Two settings for this job:

- `GITHUB_DATA=snapshot` makes the build use the saved GitHub data in `src/data/github.snapshot.json`. A CI run then
  never fails because the GitHub API was slow or rate-limited.
- `PW_BUNDLED=1` tells Playwright to use its own Chromium. Locally it uses the one installed on the machine.

The screenshot tests are skipped when the `CI` variable is set (GitHub sets it). Fonts render a few pixels
differently on GitHub's machines, so those tests would fail for no real reason. See
[Matching real Ubuntu](./fidelity.md#screenshot-tests).

### Job 2: the docs site

Installs and builds `docs-site/`. The Docusaurus config sets `onBrokenLinks: 'throw'`, so **a broken link in these
docs fails CI**.

### When CI fails

1. Open the run on GitHub, under the **Actions** tab, and find the red step.
2. If browser tests failed, download the `playwright-report` artifact, unzip it, and open it with
   `bunx playwright show-report playwright-report`. Each failed test has a screenshot and a step-by-step trace.
3. Run the same command locally to reproduce it.

## Deployment: Cloudflare Workers

The site is a static folder (`dist/`), served by a **Cloudflare Worker** with static assets. A Worker is a small
program that runs in Cloudflare's data centres around the world. Here it serves files, plus one small check for
Firefox (see [The page check](#the-page-check)).

| Setting | Value |
| --- | --- |
| Worker name | `portfolio-un` |
| Git repository | `aeron-gh/portfolio-un` |
| Production branch | `master` |
| Root directory | `/` |
| Build command | `bun run build` |
| Deploy command | `npx wrangler deploy --assets=./dist --name=portfolio-un --compatibility-date=2026-10-01` |
| Build variable | `BUN_VERSION=1.4.0` |
| Domain | `mraeron.tech`, `www.mraeron.tech` |

These docs ship in the same deploy. `bun run build` builds the site, then the docs into `dist/docs/`, so they are
served at [mraeron.tech/docs](https://mraeron.tech/docs/). The Docusaurus config sets `baseUrl: '/docs/'` to match.
There is no separate docs Worker and no docs subdomain.

Cloudflare's **Workers Builds** watches the repository. **Every change to `master` (each merged pull request) builds
and deploys.**

The Worker also has a config file, `wrangler.jsonc` at the root. It holds the Worker's name, the folder to serve and
the Worker script.

### Preview builds are off

Cloudflare can also build every pull request as a **preview** (Worker Previews, an open beta since September 2026).
It is **turned off** ("Builds for Preview branches", under **Settings → Build → Previews Base**).

Why: preview builds don't use the production settings, and there is no documented place to give them build
variables. So they run with Cloudflare's default Bun (1.2.15), which can't read our `bun.lock` ("Unknown lockfile
version"). Every preview build failed, and every pull request showed a red Cloudflare check. Production builds are not
affected: they have their own `BUN_VERSION=1.4.0`.

Nothing is lost on safety: CI builds the site and runs every test on each pull request. Only the preview link is
missing.

To turn previews back on, Cloudflare first has to offer a way to set `BUN_VERSION` for preview builds. The preview
command (`npx wrangler preview`) takes the Worker's name and folder from `wrangler.jsonc`, which is already in place.

`--assets=./dist` means "serve this folder". It replaces only the folder in `wrangler.jsonc`, the rest of that
file still applies (wrangler's `validateAssetsOptions`). The `compatibility-date` pins how
Cloudflare's runtime behaves, so a later Cloudflare change can't alter the site by surprise.

The production build has no `GITHUB_DATA`, so it fetches **live** GitHub data. If GitHub fails, it falls back to the
snapshot. See [GitHub data](./homepage/github-data.md).

### The page check

The desktop's Firefox shows other websites in a frame. Many sites forbid that with an `X-Frame-Options` or
`Content-Security-Policy: frame-ancestors` header, and a page can't read another site's headers. So Firefox asks the
Worker first: `GET /api/page?url=…`.

| File | What it does |
| --- | --- |
| `worker/index.ts` | The Worker. `run_worker_first: ["/api/*"]` in `wrangler.jsonc` sends only `/api/*` here; every other path is served as a file without running any code |
| `worker/page.ts` | Asks Cloudflare's DNS whether the name exists, fetches the page with the visitor's user agent, and answers `{ url, frame, title, icon }` or `{ url, error }` |
| `worker/frame.ts` | The browser's own rules: the HTML standard for `X-Frame-Options`, CSP Level 3 for `frame-ancestors` |

The answer is cached at Cloudflare for an hour. Requests from other websites get `403`: browsers send
`Sec-Fetch-Site: same-origin` only for our own pages. `scripts/serve-dist.ts` answers the same path, so a local build
behaves like production. The browser tests stub it, so they never reach the internet.

Firefox also opens our own pages, such as the homepage and these docs. By default a Worker's `fetch()` to its own
domain skips Workers and goes to the domain's origin server, and this site has none, so the check got an error page
with no title. The `global_fetch_strictly_public` flag in `wrangler.jsonc` sends those requests through Cloudflare's
public front door, like a visitor's. It has no effect in local `workerd`, so only the live site shows it.

### How a change reaches the site

Cloudflare deploys `master` without waiting for GitHub Actions. So the gate is on `master` itself: a GitHub
**ruleset** named "Protect master" means nothing reaches `master` without passing CI first.

| Rule | Effect |
| --- | --- |
| Pull request required | Nobody can push to `master` directly, not even the owner |
| Required checks | A pull request can't be merged until both CI jobs are green |
| No force-push, no deletion | `master`'s history can't be rewritten or lost |

The repository also allows **squash merging only**, with the pull request's title as the whole commit message. Each
pull request becomes exactly one one-line commit on `master`. The branch is deleted after the merge.

```bash
git switch -c fix-dock-menu        # 1. a short-lived branch for one change
# … edit, test, commit …
git push -u origin fix-dock-menu   # 2. push it
gh pr create --fill                # 3. open a pull request; CI runs on it
gh pr checks --watch               # 4. wait for green
gh pr merge --squash               # 5. merge: master changes, and Cloudflare deploys
git switch master && git pull      # 6. back to an up-to-date master
```

### DNS

The domain's DNS is on Cloudflare. The site's records are managed by the Worker's custom domain settings. The email
records (MX and TXT) belong to the mail provider and must not be touched.

## Before Cloudflare

Until October 2026, the old site was served by GitHub Pages. Pages is now turned off. The last version of the old site
is kept on the `legacy-site` branch.
