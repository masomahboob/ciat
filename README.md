# CIAT website

Marketing site for the Canadian Institute of Applied Technology (CIAT). Vanilla HTML, Tailwind CSS v4, GSAP
(ScrollTrigger, SplitText). MVP for investors: photography, partners and regulatory status are placeholders.

## Run

```bash
npm install
npm run dev      # http://localhost:4321, rebuilds and reloads on change
npm run build    # static site in dist/
```

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` builds the site and publishes `dist/` on every push to `main`.

1. In the repository on GitHub: Settings, Pages, Build and deployment, Source: **GitHub Actions**.
2. Push to `main` (or run the workflow by hand from the Actions tab).
3. The site appears at `https://masomahboob.github.io/ciat/`.

The site is served from the `/ciat/` subfolder, so the workflow passes `BASE_PATH=/ciat` to the build, which
prefixes every root-relative link and asset path. With a custom domain (Settings, Pages, Custom domain) the base
path becomes empty automatically and nothing else changes. To test a subfolder build locally, in PowerShell:
`$env:BASE_PATH='/ciat'; npm run build` (in Git Bash prefix `MSYS_NO_PATHCONV=1`, or it rewrites `/ciat` into a
Windows path). Clear it afterwards with `Remove-Item Env:BASE_PATH`.

## Pages

| URL | Source |
| --- | --- |
| `/` | `src/pages/index.html` |
| `/schools/` | `src/pages/schools.html` |
| `/schools/<slug>/` (6 pages) | generated from `src/data/schools.mjs` by `schoolPage()` in `src/templates/blocks.mjs`. All six schools are open, two-year diplomas. |
| `/admissions/` | `src/pages/admissions.html` (`?interest=<school-slug>` pre-ticks a school) |
| `/outcomes/` | `src/pages/outcomes.html` |
| `/about/` | `src/pages/about.html` (partner and investor contact form at `#contact`) |
| `/404.html` | `src/pages/404.html` |

To change a school's copy, edit `src/data/schools.mjs`. The home gallery, the schools index, the menu and the
school pages all read from it.

## Design system

- **Colour:** dark blue and royal blue lead. The royal gradient (`--grad-royal`) is the signature and the
  default fill of school, subject, mini and role cards; on hover they deepen to `--grad-deep`. Gold is the single
  warm accent, used small (Kabul on the map, the top-ten cell). All values live in `src/tokens.css`; never add a
  hex value anywhere else.
- **Buttons:** solid and flat, modelled on jobs.af: 48px tall, 24px padding, 10px corners, a hairline shadow,
  no gradients, glows, borders or glass. `btn-primary` (royal), `btn-dark`, `btn-ghost` (white on light),
  `btn-light` (white on dark).
- **Logo:** a royal square with "CIAT" on one line, and "Canadian Institute / of Applied Technology" beside it
  (`src/partials/logo.html`).
- **Schools menu:** the six schools as a list (name and promise) on the left, and a large photo of the school under
  the pointer on the right. Preview photos load on first open. Built by `schoolMenu()` in `src/templates/blocks.mjs`.
- **Shape:** panels 32px, media 24px, cards 20px, inner panels and inputs 14px, buttons 10px, tags pill.
  Cards often hold a nested inner panel (the jobs.af structure).
- **Type:** Bricolage Grotesque for headings, Instrument Sans for text, Geist Mono for small numbers. Fonts come
  from `@fontsource-variable/*` and are copied into `dist/assets/fonts` by the build.
- **Icons:** Phosphor. `<!-- @icon name -->` (light) or `<!-- @icon name:duotone -->`, `:bold`, `:fill`.
- **Copy:** short, plain Canadian English, no em or en dashes, one action everywhere: "Register interest".
  Each fact has one home per page. On the homepage: the hero owns the offer (two-year diplomas, six fields,
  Canadian standard), the statement owns practice over theory, the gallery owns the schools, "How CIAT works" owns
  the four principles and their numbers (including the top ten), and the careers section owns where graduates go.
  The top-ten mechanics live on Outcomes. Admissions ends with its own form and FAQ, not the closing panel.

## Motion (src/js/main.js)

Every animation has a job. Reduced motion turns pinning and scrubbing off and shows final states.

- Smooth scrolling: Lenis, driven by the GSAP ticker so ScrollTrigger and the page share one clock. Scrubbed
  animations use `scrub: 1`.
- Hero: full width and full height, with the header on top of it in a light-on-dark state. Two versions exist;
  `src/pages/index.html` includes one of them, so switching is one word:
  - `<!-- @include hero-code -->` (current), `heroCode` in `src/js/main.js`: the decryption field. Real code from
    all six schools (`src/data/code.mjs`) fills the hero as dim, ever-changing ciphertext that keeps the shape of
    the code, in columns drifting upward like live logs. Every second or two a block decrypts itself, typed out with
    a cursor, holds, then re-encrypts. The pointer is a decryption lens (no click action, no hint label; the code
    blends into the background with no panels). One block hides the slogan. Drawing is incremental from a glyph sheet,
    so only cells that change are repainted. Self-decrypting blocks stay clear of the headline.
  - `<!-- @include hero-map -->`, `heroMap`: the draggable world map with flights from Kabul, a pointer lens and
    city labels. Land data comes from `<!-- @gen hero-world -->` in `scripts/art.mjs`.
- The first hero (thirty seats that fly to the world while the hero is pinned) is archived in
  `src/js-legacy/hero-seats.js`, not loaded.
- Headings rise word by word (SplitText). The home statement lights up word by word as it is read.
- Home schools gallery scrolls sideways while pinned (desktop); phones get a swipe carousel.
- "How CIAT works": four cards (merit, live teaching, practice, employers) that stick and stack as you scroll;
  each settles back and dims as the next slides over it. Each card owns one number (25-30, 100%, 2 years, Top 10).
  Phones get plain stacked cards.
- Inner page heroes (Outcomes, About): `<!-- @include photo-hero {...} -->`, a full-width photo that settles in
  on load and drifts slower than the page, with the header on top in its light-on-dark state.
- Outcomes, "From thirty to ten": the section is pinned while 30 seats rank themselves by result and the top ten
  light up; the count goes from 30 to 10 and the three steps follow along. Phones and reduced motion show the final
  state ("10 of every 30 meet our partners").
- About: Canada and Kabul are two photo panels; the one under the pointer (or focus) widens and shows its details.
  Values fill with the royal gradient on hover.
- Counters, a photo that opens up on scroll, gentle parallax, the semester line that fills as you read,
  magnetic primary buttons, a cursor-following preview on the schools index, one marquee on Outcomes.
- Pinned sections must be created top to bottom; the hero is set up first for that reason.

## Media

`src/assets/media/` holds free-license Unsplash photos and one Pexels video, listed with sources in
`src/assets/media/CREDITS.md`. They stand in until CIAT's own photo shoot.

## Before launch

- Replace the stock photography and the closing video with CIAT's own shoot.
- The employer names on `/outcomes/` are placeholders with no agreement behind them, labeled as such on the
  page. Replace them with signed partners and use logos only with permission.
- Name and trademark, registration, licensing, qualification title and tuition are open decisions. Copy says
  "subject to approval" wherever it touches them. Keep it that way until confirmed.
- Curriculum topics, semesters and admissions steps are indicative.
- Connect both forms: set `data-endpoint` on the forms in `src/pages/admissions.html` and `src/pages/about.html`.
- Pages carry `noindex`. Remove it at launch.
