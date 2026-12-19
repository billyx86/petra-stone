# Petra — The rock, reimagined.

Apple-style parody marketing site with interactive Three.js 3D product renders.

We sell rocks. Premium ones. From $999.

## Open

Serve the folder (modules need a local server):

```bash
npx serve .
# or: python3 -m http.server 8080
```

Then open the URL. Or enable GitHub Pages on `main` / root.

## Tests

Pure logic (rock-warp math, finish palette, mobile menu controller, finish
picker + its persisted finish, and the WebGL fallback layer) is unit-tested
with vitest, plus markup tests for the skip link, canonical/og:url and
og-image contract:

```bash
npm install
npm test
```

CI (`.github/workflows/test.yml`) runs the suite on every push to `main`
and on pull requests, and also verifies that `og-image.svg` renders cleanly
and that the committed `og-image.png` is a valid 1200×630 PNG.

### Regenerating `og-image.png`

`og-image.png` (1200×630) is rendered from `og-image.svg` using
`rsvg-convert` (`librsvg2-bin` on Debian/Ubuntu, `librsvg` on macOS):

```bash
# Regenerate og-image.png after editing og-image.svg:
scripts/regen-og-image.sh

# Verify og-image.svg renders cleanly and og-image.png is a valid 1200x630 PNG (also run in CI):
scripts/regen-og-image.sh --check
```

`--check` checks the PNG signature and IHDR dimensions (`1200×630`) of both
the committed `og-image.png` and a fresh render of `og-image.svg`, rather
than requiring a byte-identical hash, because `librsvg` and system fonts
produce different PNG bytes across environments.

## Accessibility & resilience

- **Skip link** — the first focusable element is *Skip to content*, which
  jumps focus to `<main id="main">` (visually hidden until focused, then a
  visible pill at the top left).
- **Decorative 3D canvases** — `.hero-canvas-wrap` and the `.product-visual`
  wrappers carry `aria-hidden="true"` so decorative renders stay out of the
  accessibility tree while the adjacent copy carries the product details.
- **Finish picker keyboard support** — the hero finish swatches follow the
  APG *radio-group* pattern: a roving `tabindex` keeps exactly one swatch in
  the tab order (the selection, or the first until you pick), and
  `←` / `→` / `↑` / `↓` move focus *and* selection with wraparound, `Home` /
  `End` jump to either end. Enter/Space keep native button activation.
- **Finish choice is remembered & synced across tabs** — the picked finish is
  stored in `localStorage` (`petra.finish`), re-applied on load, and synced
  to other open tabs via the `storage` event. Storage access is guarded:
  private mode, disabled storage and a corrupted value fall back cleanly.
- **WebGL & CDN module-load fallback** — Three.js and `OrbitControls` are
  loaded dynamically inside `boot3D()` rather than via static top-level
  imports. If the CDN is unreachable (offline, CSP block, or import-map
  failure), `app.js` logs a single warning, swaps every canvas in place for
  the labelled static placeholder, removes the drag hint, and leaves the
  rest of the page (mobile menu, finish picker, buy toast, scroll reveal,
  nav shadow) working. The same in-place fallback runs via `mountScene()`
  if the browser has no WebGL, if a renderer throws, or if a WebGL context
  is lost mid-session and does not recover. The fallback helpers live in
  `lib/webgl.js` and both failure modes are covered by jsdom tests.

## Stack

- HTML / CSS / ES modules
- Three.js via CDN import map
- No build step

Parody. Not affiliated with Apple Inc.
