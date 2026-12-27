---
sidebar_position: 7
title: Testing
---

# Testing

There are three kinds of tests. Each one catches a different kind of mistake.

| Kind | Folder | Runs in | Count | Catches |
| --- | --- | --- | ---: | --- |
| **Unit** | `tests/unit/` | Bun, no browser, about 10 s, most of it for `svelte-names` | 388 | Wrong rules: window maths, sort orders, saved-data checks |
| **Build** | `tests/build/` | Bun, reading `dist/` | 40 | Broken HTML, missing tags, files that grew too big |
| **Browser** | `e2e/` | Playwright with real Chromium | 266 | Wrong behaviour: clicks, keys, focus, timing, looks |

```bash
bun run test        # unit
bun run test:build  # build the site, then check it
bun run test:e2e    # build the site, then run the browser tests
bun run check       # type check (astro check)
```

See [Scripts and tests](./project-structure/scripts-and-tests.md) for what each file covers.

## Why the code is split for testing

Desktop logic lives in plain `.ts` files with no Svelte in them: `windows.ts`, `dock.ts`, `shortcuts.ts`,
`settings.ts` and so on. Bun can test those directly, with no browser, in milliseconds.

The `.svelte` files only draw things and pass events to those rules. So most bugs can be pinned by a fast unit test.
Only behaviour that needs a real page (focus, pointer events, timing, layout) needs a browser test.

## Browser tests

Some setup in `playwright.config.ts` keeps the tests honest and steady:

| Setting | Why |
| --- | --- |
| Port **4399**, serving the built `dist/` | Tests run against what visitors get, never against dev code. `astro dev` uses 4321, so the two can't mix |
| `reducedMotion: 'reduce'` | Animations finish at once, so tests don't wait or race them |
| A saved `ubuntu.welcome.v1` | Every test starts as a returning visitor, so the welcome banner doesn't cover what tests click. The welcome test clears it |
| System Chromium (`/usr/bin/chromium`) locally | Uses the browser that is already installed. Set `PW_BUNDLED=1` to use Playwright's own (CI does) |
| `fullyParallel: true` | Each test gets its own page, so they can all run at once |

### Helpers the tests use

- **`?test-apps`** in the URL adds two hidden apps, "Test Window" and "Test Utility". They let tests open real windows
  before the real apps exist.
- **`window.ubuntu`** has small hooks: `launch(app)`, `windows()`, `overview()`, `panel()`, `notify(n)`, `lock()` …
  Tests use them to set up a state quickly, or to read the state behind the screen. They call the same functions a
  click would.
- **`page.clock`** is Playwright's fake clock. Tests that check timing (a 60-second countdown, a 4-second banner, a
  5-minute idle lock) move time forward in one step instead of waiting.

### Writing a browser test

Test what a visitor does and sees. Use roles and names, the way a screen reader would find things:

```ts
await page.getByRole('dialog', { name: 'System' }).getByRole('button', { name: 'Power Off Menu' }).click();
await expect(page.getByRole('alertdialog').getByRole('heading')).toHaveText('Power Off');
```

This tests the accessibility too. If a button loses its label, the test can't find it, so it fails.

**Red, then green.** For a bug, write the test first and watch it fail for the right reason. Then fix the code.
A test that never failed may not test anything. One example: a test for Shift+Tab in a menu passed even before the
fix, because with only two items, going back one is the same as going forward one. With three items, it failed as it
should.

### When a test is flaky

A test that passes and fails at random usually means the code has a real timing bug, not that the test is bad. One
example: Alt+Tab sometimes picked the wrong window when the machine was busy. The cause was that the switcher appeared
under the resting pointer and took hover as a choice. GNOME ignores the pointer for 500 ms after the switcher appears.
Copying that rule fixed the real bug and the flaky test together.

### Testing a slow connection

Parts that load on demand (the Overview, menus, the homepage's command menu) arrive a moment after they are asked
for. On a fast machine that moment is too short to notice, so a bug in it never shows. To test it, a test can **hold
the file at the network** until it says so:

```ts
let release!: () => void;
const gate = new Promise<void>((r) => (release = r));
await page.route(/\/_astro\/Overview\.[\w-]+\.js$/, async (route) => {
  await gate;            // the file waits here…
  await route.continue();
});
// … click Activities, type, press Esc: all while the Overview's code is still on its way …
release();               // … and arrives only now
```

This is not a fixed wait, so the test is not slow and not flaky. The "slow" moment lasts exactly as long as the test
needs.

## Size budgets

Speed is a feature. So the sizes that matter have hard limits, and a test fails the build if one is crossed.

| What | Limit | Test |
| --- | --- | --- |
| Desktop JavaScript loaded at start (gzip) | **48 KB** | `tests/build/desktop-budget.test.ts` |
| Desktop page CSS (gzip) | **21 KB** | `tests/build/desktop-budget.test.ts` |
| Preloaded Ubuntu Sans font files | **60 KB** | `tests/build/desktop-budget.test.ts` |
| The file system seed written into the page (gzip) | **15 KB** | `tests/build/desktop-budget.test.ts` |
| Each surface and app loaded on demand (gzip) | **25 KB** (Files **30 KB**), and in its own file | `e2e/desktop-budget.e2e.ts` |
| pdf.js, loaded only when the first PDF opens (gzip) | not limited: about 132 KB plus a 378 KB worker | none |
| Icons downloaded during boot, login and the first session | **54 KB** | `e2e/desktop-budget.e2e.ts` |
| Homepage fonts preloaded | at most **2** files | `tests/build/shell.test.ts` |

**gzip** is the compression the server uses when it sends a file. The limits are on the compressed size, because
that is what travels over the network.

### When a budget fails

Don't raise the limit first. Ask whether the code needs to load at start. Menus, dialogs, Quick Settings, the
Overview, the date menu and the switcher are all loaded **on demand**: the first time they open, or quietly in the
background after login. That is done in `src/desktop/shell/surfaces.ts`:

```ts
export const loadQuickSettings = () => import('./QuickSettings.svelte');
```

A dynamic `import()` tells the bundler to put that component in its own file. The browser downloads it only when the
function is called. Moving the desktop's menus, popovers, switcher and dialogs behind `import()` brought the start-up
JavaScript from about 47.5 KB back under 45 KB. The limit was later raised to 46 KB for the dock's Trash and for
dialogs attached to their window: both must work from the first frame, so they can't load later. It went to 47 KB
when apps began to carry their own CSS (`<svelte:options css="injected" />`). Svelte's 108-byte helper for that joins
the start-up file, but each app's CSS leaves the page, so the desktop downloads about 2 KB less at start.

Then look at **how** the start-up code is split. Left alone, the bundler cut it into 19 small files, because some of
the same modules are shared with code loaded later. Small files compress worse, and each one is a request. A
`codeSplitting` group in `astro.config.mjs` puts every module the desktop loads at start (Rolldown's built-in
`$initial` tag) into one file. Code loaded on demand is not touched. That took the start-up JavaScript from
46.7 KB to 42.5 KB, in 3 files.
