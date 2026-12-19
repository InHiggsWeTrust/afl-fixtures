# AFL Fixtures

A mobile-first fixture and results client for an AFL season: every match in a
date-grouped list, filterable by round, team and venue, with the filters kept
in the URL so any view can be shared or refreshed.

Built with Vite, React 19, TypeScript (strict), Tailwind CSS v4 and TanStack
Query. There is no component library: UI primitives, including the dropdowns,
are built from scratch with keyboard support and accessible semantics.

## Reviewer quick start

Requires Node.js `^20.19.0` or `>=22.12.0` and npm.

```bash
npm ci
cp .env.example .env.local
# Add the supplied fixture URL and optional logo base URL to .env.local.
npm run dev
```

Open the local URL printed by Vite. Try Round 12 to see byes, combine the team
and venue filters, or choose **View Demo Fixtures** for a separate fictional
season of upcoming unscored matches. Demo mode works without configuring the
fixture endpoint.

Run `npm run lint`, `npm test` and `npm run build` to check the submission.
CI is configured to run the same checks on pushes and pull requests using Node 24.

## Contents

- [Reviewer quick start](#reviewer-quick-start)
- [Features](#features)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Architecture and decisions](#architecture-and-decisions)
- [Testing](#testing)
- [Trade-offs and known limitations](#trade-offs-and-known-limitations)
- [Future improvements](#future-improvements)

## Features

**Required**

- A list of every match returned by the fixture API.
- Each match card shows the date, both team names and logos, the scores and the venue.
- Filter by round, including an "All Rounds" option and the finals rounds.

**Extra credit**

- Filter by team (home or away), including the rounds where that team has a bye.
- Filter by venue.
- All three filters combine, with a live match count, removable filter chips
  and a one-click "Reset filters".
- Filters are synced to the URL (`?round=R03&team=ADEL&venue=AO`), so views
  are shareable and survive a refresh.

**Beyond the brief**

- Authentic AFL scoring: total points up front, `goals.behinds` beside it,
  the winner in bold and the loser muted, plus the margin ("Richmond by 33").
- Kickoff times shown in each venue's own time zone, with the zone
  abbreviation (`7:25 pm AEDT`, `3:20 pm AWST`, `12:20 pm GMT+8` in Shanghai).
- Matches grouped under sticky date headings that sit beneath a sticky round bar.
- Finals badged by type (Qualifying Final, Grand Final, ...).
- A "Teams on a Bye" strip, so bye rounds explain themselves.
- Skeleton loading, a retryable error state with user-safe messages, and an
  empty state that offers a way out.
- Logo fallback: a missing or broken logo becomes a badge with the squad code,
  at the same size, so the layout never shifts.
- URL values are validated against the data: `?round=R99` is ignored rather
  than producing a blank page, and `?team=adel` resolves to `ADEL`.
- An opt-in demo season shows hypothetical future matches with no scores or
  winners, separately from the API-backed 2019 results.

## Getting started

**Prerequisites:** Node.js `^20.19.0` or `>=22.12.0` (required by Vite 8), and npm.

```bash
npm install
cp .env.example .env.local   # then fill in the two values, see below
npm run dev
```

### Configuration

The app needs two values, both supplied in the assessment brief. They are read
from `.env.local`, which is gitignored:

| Variable                  | Required | Purpose                                                                 |
| ------------------------- | -------- | ----------------------------------------------------------------------- |
| `VITE_FIXTURE_API_URL`    | Yes      | Full URL of the fixture endpoint.                                       |
| `VITE_TEAM_LOGO_BASE_URL` | No       | Base URL of the logo bucket. Logos resolve to `<base>/<squad code>.svg`. |

The endpoints are deliberately **not** committed to this repository; see
[Endpoint configuration](#9-endpoint-configuration).

If `VITE_FIXTURE_API_URL` is missing, the app says so on screen instead of
failing silently. If `VITE_TEAM_LOGO_BASE_URL` is missing, teams are shown with
their squad-code badge.

Restart the dev server after changing `.env.local`; Vite reads it at startup.

### Demo mode

Choose **View Demo Fixtures** or open the app with `?demo=1`. The two demo
rounds are fictional and are not an official AFL schedule. Their dates use
July of the next calendar year, calculated when the app loads; consequently a
shared demo URL can show different dates after the year changes. Filters and
the demo flag are shareable in the URL. Switching modes clears round, team and
venue filters while preserving unrelated URL parameters; filter changes and
mode switches replace the current history entry.

The demo works without the fixture API and does not modify or mix with its
data. Team logos still use the configured logo base, with the usual fallback.
The scheduled status is a stand-in, not a verified live API status. Matches
do not automatically acquire scores or change status when their dates pass.

## Scripts

| Command              | What it does                                               |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | Start the dev server with hot reload.                      |
| `npm run build`      | Type-check (`tsc -b`) and build for production to `dist/`. |
| `npm run preview`    | Serve the production build locally.                        |
| `npm test`           | Run the test suite once.                                   |
| `npm run test:watch` | Run the tests in watch mode.                               |
| `npm run typecheck`  | Type-check without building.                               |
| `npm run lint`       | Lint with ESLint.                                          |

## Project structure

```text
src/
├── api/
│   └── fixture.ts              # Fetch client, typed errors, timeout, logo URL helper
├── data/
│   └── demoFixture.ts          # Separate, fictional future season
├── components/
│   ├── ui/                     # Generic, domain-free primitives
│   │   ├── Badge.tsx
│   │   ├── Button.tsx
│   │   ├── EmptyState.tsx
│   │   ├── Select.tsx          # Accessible select-only combobox
│   │   └── Skeleton.tsx
│   ├── layout/
│   │   └── Header.tsx
│   └── fixture/                # Components that know about fixtures
│       ├── ByeStrip.tsx
│       ├── FilterBar.tsx
│       ├── MatchCard.tsx
│       ├── MatchList.tsx
│       ├── RoundSelector.tsx
│       └── TeamLogo.tsx
├── hooks/
│   ├── useFixture.ts           # TanStack Query hook; normalizes in `select`
│   ├── useFixtureFilters.ts    # URL-synced filter state + memoized filtering
│   ├── useFixtureMode.ts       # Opt-in demo mode
│   └── useSearch.ts            # Shared URL state store
├── types/
│   └── fixture.ts              # Raw API contract and the normalized model
├── utils/
│   ├── cn.ts                   # Class name joiner
│   ├── filterFixture.ts        # Pure round/team/venue filtering
│   ├── formatters.ts           # Dates, time zones, scores, winners, grouping
│   └── normalizeFixture.ts     # phases → rounds → matches, byes split out
├── test/                       # Test setup, sample season and render helpers
├── App.tsx
├── main.tsx
└── index.css                   # Tailwind v4 `@theme` design tokens
```

Tests sit next to the code they cover (`*.test.ts` / `*.test.tsx`).

Data flows one way:

```text
fetchFixture ──► TanStack Query cache (raw)
                      │ select: normalizeFixture
                      ▼
               NormalizedFixture ──► useFixtureFilters ◄──► URL query string
                                            │
                                            ▼
                          RoundSelector · FilterBar · MatchList
```

## Architecture and decisions

### 1. Custom Tailwind primitives instead of a UI library

The brief ruled out shadcn/ui and similar, and for an app this size that is
the right call anyway: five primitives are cheaper to own than a dependency is
to theme and audit.

The one genuinely hard component is the dropdown. `Select` implements the
WAI-ARIA **select-only combobox** pattern:

- DOM focus never leaves the trigger. The highlighted option is exposed with
  `aria-activedescendant`, which is how assistive tech expects a `<select>`
  to behave.
- Keyboard: `↑`/`↓`, `Home`/`End`, `PageUp`/`PageDown`, `Enter`/`Space` to
  choose, `Esc` to dismiss, `Tab` to choose and move on.
- Type-ahead by label, including cycling through options when one letter is
  repeated and treating a space as part of the search ("st k" finds St Kilda).
- Dismissal on outside press as well as blur, because Safari does not focus a
  button when it is clicked.

Design tokens live in [`src/index.css`](./src/index.css) under Tailwind v4's
`@theme`, so components use `bg-afl-navy` or `text-ink-muted` and never a hex
value. Where a component has variants (button size, skeleton shape), they are
props rather than overriding classes: two utilities that set the same property
resolve by stylesheet order, not by the order they are written in, so
"override with `className`" is unreliable.

### 2. Normalizing in TanStack Query's `select`

The API returns a nested tree (`phases → rounds → matches`). The UI wants flat
lists: matches, byes, rounds, teams, venues.

[`useFixture`](./src/hooks/useFixture.ts) keeps the **raw** response in the
query cache and derives the flat model in `select`:

- `select` is memoized against the cached data and the function reference.
  `normalizeFixture` is a module-level function, so normalization runs once
  per successful fetch, not once per render or per subscriber.
- The cache stays a faithful copy of the server response, which keeps
  refetching and any future second view of the same data straightforward.
- [`normalizeFixture`](./src/utils/normalizeFixture.ts) is a pure function,
  tested without React or a network.

Everything expensive happens once in that step: winners are decided, matches
are sorted chronologically, each match gets its venue-local date key, and the
team and venue lists are deduplicated and sorted.

### 3. Type modelling

[`types/fixture.ts`](./src/types/fixture.ts) has two layers.

The **raw** layer mirrors the API. `RawMatch` is a `ScheduledMatch | ByeMatch`
union, and `ByeMatch` declares `away`, `date` and `venue` as `never`, so
`bye.venue.name` is a compile error rather than a runtime crash.

One subtlety: the discriminant is nested (`status.code`), and TypeScript only
narrows a union on a *direct* property. `if (match.status.code === 'BYE')`
would not narrow `match`, so the `isByeMatch` type guard does that job.

The **normalized** layer fixes this for the rest of the app: `FixtureMatch`
and `FixtureBye` carry a top-level `kind`, and nothing outside
`normalizeFixture` ever sees a raw match.

Types describe what the API promises; they do not enforce it. The normalizer
therefore also checks each entry at runtime and skips anything unusable
(a non-bye entry with no venue, a `null` in the list) instead of throwing
part-way through a render.

### 4. URL-synced filters

[`useFixtureFilters`](./src/hooks/useFixtureFilters.ts) makes the query string
the **single source of truth**. There is no parallel `useState` to keep in
step with it.

- `window.location.search` is read through `useSyncExternalStore`, the
  purpose-built hook for external mutable sources. It subscribes to `popstate`,
  so Back and Forward work.
- Writes use `history.replaceState`. Filters are view state rather than
  navigation: tapping through 27 round pills should not leave 27 entries for
  the Back button. Back returns to the previous history entry rather than
  undoing individual filter changes.
- Values from the URL are validated against the loaded fixture. Unknown values
  are dropped and the address bar is tidied; lookups are case-insensitive and
  accept the short round form (`r3` resolves to `R03`). Nothing is rewritten
  until the data has loaded.
- Unrelated query params (campaign tags, for example) are preserved.
- The filtering itself is a pure function
  ([`filterFixture`](./src/utils/filterFixture.ts)), memoized on the fixture
  and the three filter values.

### 5. Bye rounds

In rounds 12 to 14 the API returns "matches" with `status.code === "BYE"` that
have a home squad and nothing else: no opponent, score, date or venue.

- They are split out during normalization into their own `byes` list, so no
  rendering code has to ask whether a match is real.
- They render as a **"Teams on a Bye"** strip below the match list, grouped by
  round.
- Filter semantics:
  - **Round** shows that round's byes.
  - **Team** shows that team's byes. Round 12 + Hawthorn gives no matches and
    one bye, which is shown as exactly that rather than as "No matches found".
  - **Venue** hides byes, because a bye has no venue to match.
- Teams that only ever appear as a bye are still offered in the team filter.

### 6. Time zones

Each match has a UTC instant and its venue's IANA zone. Every date and time is
formatted with `Intl.DateTimeFormat` in the **venue's** zone, because fixtures
are conventionally read in ground time: a 7:25 pm bounce at the MCG is
"7:25 pm" whether you are reading in Perth or London. The zone abbreviation is
shown beside it so that is never ambiguous.

- **Grouping** uses the calendar date at the venue, derived from the instant
  and the zone. One instant can fall on different days at different grounds
  (11:30 pm Saturday in Perth is 1:30 am Sunday in Melbourne), so grouping by
  UTC date or by the viewer's date would both be wrong.
- **Deterministic output.** Formatters use `formatToParts` and assemble the
  string by hand. Finished strings differ between ICU versions (comma
  placement, the space before "pm"), which would make the UI vary between
  browsers and make tests fail between Node versions.
- **Cached formatters.** Constructing an `Intl.DateTimeFormat` is expensive
  and a season has hundreds of dates, so one is built per format and zone.
- **Fallbacks.** An unrecognised zone throws a `RangeError` in `Intl`. That is
  caught, and the card falls back to the venue-local date and time strings the
  API also provides.

During development, venue-local times were manually checked against the live
payload. The committed tests cover all nine zones observed in that feed (see
[Testing](#testing)).

### 7. One DOM for both card layouts

`MatchCard` is stacked rows on mobile and a three-column row from `md` up. It
does this with **one** set of elements placed explicitly on a CSS grid
(2 columns on mobile, 5 from `md`), not with two copies of the markup toggled
by `hidden`.

Duplicated markup doubles the DOM for 207 cards and is easy to get out of
step. With one DOM the reading order is the same at every width: home team,
home score, away team, away score.

### 8. Errors and resilience

- [`fetchFixture`](./src/api/fixture.ts) throws a typed `FixtureApiError`
  (`config`, `network`, `timeout`, `http`, `parse`) whose message is written
  for users. Any other error is shown as a generic message, so internals never
  reach the screen.
- Requests time out after 15 seconds. Without that, a connection that never
  answers would leave the skeleton up indefinitely.
- Retries are selective: up to two automatic retries, but none for a missing
  endpoint or a 4xx response, which a retry cannot fix.
- Cancellation is passed through untouched, so TanStack Query treats an
  aborted request as a cancel rather than a failure.
- If a background refresh fails while data is already on screen, the data
  stays; the error state only replaces the list when there is nothing to show.

### 9. Endpoint configuration

The fixture endpoint and logo bucket are read from environment variables and
are not committed. They were supplied privately for this assessment, so they
are treated as not mine to publish.

To be clear about what this does and does not achieve: there are **no secrets**
in this project. The endpoints need no API key, and any `VITE_*` value is
compiled into the client bundle, so anyone using a deployed build can see the
URL in their network tab. Keeping them in `.env.local` keeps them out of
source control and its history; it does not make them confidential at runtime.

Tests never touch the real endpoints: Vitest is given placeholder values
([`vite.config.ts`](./vite.config.ts)) that take precedence over any local
`.env` file, and `fetch` is stubbed.

### 10. Accessibility

- Landmarks, a skip link, one `h1`, and date headings as `h2` so the list can
  be navigated by heading.
- The round bar is a `radiogroup` with a roving tabindex: one tab stop, arrow
  keys to move, instead of 28 tab stops before the filters.
- The match count is a polite live region, so filter changes are announced.
  Load failures use `role="alert"`.
- Scores are also given in words for screen readers ("14 goals, 13 behinds,
  97 points"), and the result is stated as a sentence, since bold and muted
  text are purely visual.
- The finals badge is white on red (4.9:1). Unselected finals pills use navy
  text on a red tint on hover to maintain text contrast.
- Animations respect `prefers-reduced-motion`.
- Touch targets: selects and primary buttons are 44px tall and round pills
  40px. The secondary filter chips and their reset button are 32px, above the
  WCAG 2.2 AA minimum of 24px but below the 44px guideline.

## Testing

```bash
npm test
```

Tests use Vitest, React Testing Library and `user-event`. They query by role
and accessible name wherever possible, so they double as a check on the
accessibility tree.

| Area             | What is covered                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| Normalization    | Flattening and ordering, BYE separation, finals types, venue-zone date keys, malformed and partial payloads.      |
| Filtering        | Round, team (home or away, plus byes) and venue; alone, combined, and combinations that match nothing.            |
| Formatters       | Kickoff times in all nine feed zones, date headings, scorelines, winners, margins, grouping and fallbacks.        |
| URL sync         | Parsing, serialising, validation, deep links, `popstate`, preserved params, no extra history entries.             |
| API client       | Config, HTTP, network, parse and timeout errors; cancellation; logo URL building.                                 |
| Components       | `MatchCard` winner, finals and unscored rendering; `TeamLogo` fallback; `MatchList` loading, error, empty states. |
| Keyboard         | The full `Select` and `RoundSelector` keyboard contracts.                                                         |
| App (end to end) | Loading, each filter, combined filters, reset, shareable URLs, error then recovery.                               |

The sample season in [`src/test/fixtures.ts`](./src/test/fixtures.ts) uses
real 2019 results, ids, venues and zones, trimmed to the rounds needed to
reach every code path.

To check time-zone independence, run the suite under another zone, for example
`TZ=America/Los_Angeles npm test` or `TZ=Asia/Tokyo npm test`. Mutation checks
were performed manually during development; they are not automated in the repo.

## Trade-offs and known limitations

- **Only completed matches exist in the data.** The 2019 feed contains just
  two statuses, `COMP` and `BYE`. The "vs + kickoff time" card for unscored
  matches and the in-progress state are implemented and tested, but against
  stand-in status codes; I have not seen what the real API sends for a
  scheduled or live match.
- **Browser coverage.** The UI was checked in Chromium at phone (390px) and
  desktop (1100 to 1280px) widths, including keyboard navigation through
  rounds, filters, empty-state reset and demo mode. It has not been tested on
  a real iOS or Android device, in Safari or Firefox, or with a screen reader.
  The accessibility claims above rest on the ARIA patterns and the role-based
  tests, not on an assistive-technology audit.
- **No list virtualisation.** "All Rounds" renders all 207 cards. That is
  fine at this size (logos are lazy-loaded), but would need windowing for a
  much longer list, which in turn complicates sticky headings and
  find-in-page.
- **`replaceState`, not `pushState`.** Back returns to the previous history
  entry rather than undoing the last filter. See
  [URL-synced filters](#4-url-synced-filters).
- **Venue time only.** There is no "show in my time zone" option.
- **Zone abbreviations come from the browser.** Australian zones have familiar
  ones (AEDT, AWST); Shanghai renders as `GMT+8`, because ICU has no agreed
  English abbreviation for China Standard Time.
- **Byes in "All Rounds".** With no round selected, all 18 byes are listed in
  one strip at the very bottom of the season, a long way from their rounds.
- **Envelope-only response validation.** The response is checked for a
  `phases` array and each entry is checked as it is normalized. A schema
  library (Zod, Valibot) would give precise error reporting, at the cost of a
  dependency.
- **No offline support or persisted cache.** A refresh always refetches.

## Future improvements

- A toggle between venue time and the viewer's local time.
- Interleave byes with their round in the "All Rounds" view, or add
  jump-to-round navigation with scroll-spy on the round bar.
- Faceted filters: show per-option match counts and disable options that
  would lead to an empty result.
- A match detail view (quarter-by-quarter scores, ladder context).
- Live support: polling or server-sent events during a round, with a "Live"
  state on cards.
- Playwright end-to-end tests across real browsers, plus automated `axe`
  checks and a screen-reader pass.
- A deployed preview, if publishing the configured endpoint is appropriate.
- Schema validation of the API response, with reporting.
- Dark mode. The tokens are already centralised in `@theme`, so this is
  mostly a second palette.
- Windowing for the full-season list if the data grows.
