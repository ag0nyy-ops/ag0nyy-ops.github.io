> **License:** source-available, view and learn only. Not open source. See [LICENSE](LICENSE) before cloning, forking or using this code.

# ag0nyy-ops.github.io

My portfolio and commissions page: data analysis, IT support, basic app security, Discord bots and websites.

**Live:** [https://ag0nyy-ops.github.io](https://ag0nyy-ops.github.io/)

## Stack

Plain HTML, CSS and a little JavaScript. No framework, no build step, no dependencies.

- `assets/fonts/`: self-hosted IBM Plex Mono, IBM Plex Sans and UnifrakturMaguntia (OFL 1.1). No third-party requests.
- `index.html`: the page, plus two SVG filters (chromatic aberration and a liquid warp)
- `assets/css/style.css`: almost everything. It's organised in `@layer`s and commented so every effect can be explained.
- `assets/js/main.js`: about 100 lines. It never animates anything; it only tells CSS what CSS can't know (cursor position, where each eye sits, idle/away state), plus the copy button and view transitions.
- `uploader/` and `privacy.html`: homepage and privacy policy for my uploader app (keep these URLs stable)

### Effects and how they're built

| Effect | Technique |
| --- | --- |
| Flashlight | huge radial-gradient overlay moved with `translate` (composited); touch devices get a CSS Lissajous wander |
| Eyes | no SVG: two-circle `mask-composite: intersect`, container query units, `atan2()`/`hypot()` pupil tracking in CSS |
| Blinking | pure CSS keyframes on `transform`, per-eye `--jdx-blink` timing |
| Pupils dilate on hover | `:root:has(a:hover)` flips a variable |
| Scroll reveals, redaction peel, title distortion, parallax | scroll-driven animations (`animation-timeline: view()` / `scroll()`) |
| "Declassified %" counter + scroll spy | `@property` integer + CSS counter; named view timelines + `timeline-scope` |
| Ink smoke | animated `@property` gradients on a quarter-size layer scaled 4× |
| Grain / VHS / RGB split | SVG `feTurbulence`, scanline gradients, `feColorMatrix` channel offsets |
| Section jumps + page changes | View Transitions (same-document and cross-document) |
| Hidden "how it's built" panel | press `?` or open "Declassify the source" in the footer |
| Custom cursor | a trailing ring, only for a real mouse (`(hover: hover) and (pointer: fine)`); fades when the mouse leaves; touch, no-JS and reduced motion keep the normal cursor |
| Right-click menu | native `popover="auto"` (Esc + click-away for free); Shift+F10 / Menu key work; Shift + right-click, links, images and selected text keep the browser menu |
| Text selection | off page-wide with `user-select`, except the Discord handle, GitHub link and prices |

`prefers-reduced-motion` turns off all motion, scares and flicker. `prefers-contrast: more` removes the darkness overlays. Browsers without scroll-driven animations get a static, fully visible page.

## Effect quality (sight levels)

The site picks one of three tiers and sets `data-fx` on `<html>`. Every tier keeps the same look; lower tiers swap expensive tricks for cheaper ones.

| Tier | Toggle label | What changes |
| --- | --- | --- |
| `full` | SIGHT: FULL | everything |
| `balanced` | SIGHT: LIMITED | pre-rendered grain only, no live SVG filters, no blend modes on full-screen layers, flashlight stays a transformed element |
| `low` | SIGHT: MIN | balanced + static smoke, simpler eyes (no fibres/lashes), no scanlines or VHS bands |

How it's chosen:

1. `?fx=full`, `?fx=balanced` or `?fx=low` in the URL always wins.
2. Otherwise the choice saved earlier in this visit (sessionStorage, gone when the tab closes).
3. `prefers-reduced-motion` forces `low`.
4. Cheap hints give a first guess: data saver, touch vs mouse, screen pixels × devicePixelRatio, and (weakly) `hardwareConcurrency`. `deviceMemory` is not used.
5. Frame sampling makes the real decision: ~2 s after load, then during scrolling. Below ~45 fps for two windows in a row drops one tier. It never goes back up during a visit.

The SIGHT toggle in the top bar cycles tiers by hand, and the "how it's built" panel shows the current tier and why. No cookies, no analytics, nothing leaves the browser.

## Other pages on the site

- `games/`: my browser games hub (Slapshot, Bucket, Southpaw, Sprint, Tackle, Moves), plain Canvas and JavaScript.
- `scrolled/`: "Scrolled", a year-on-the-feed recap that reads your TikTok data export in the browser. Nothing is uploaded.
- `samples/`: sample sites I made to show local shops what a site could look like. Not indexed, example contact info only.
- `uploader/` and `privacy.html`: see above.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Pushing to `main` deploys through GitHub Actions (`.github/workflows/pages.yml`).

One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Changing prices

Every price on the site comes from one file: `assets/data/prices.js`. Change a number there and it updates everywhere (the services list, the showpiece line and the easter egg). Each price shows as "from $X"; use `null` for "quote on request", which is also what visitors see if JavaScript is off. The word "from" and the "quote on request" text are set at the top of the same file.

## Filling in placeholders

Only finished projects go on the site; unfinished ones stay off until they ship. Nothing unfinished shows on the live site. Missing pieces are left out and marked with a `TODO` HTML comment where they go; search `index.html` for `TODO`:

- bot invite / info link (Jinzo & Cosmou case)
- a real Jinzo / Cosmou screenshot to replace the preview card

Project images live in `assets/img/`. The Skyscrob diagram and the bots preview card are generated by `node tools/make-previews.js`. The about photo is `assets/img/jay.jpg`, a 4:3 crop of the GitHub avatar (`assets/img/github-avatar.png`).

## Previews

Real screenshots of the site live in `assets/previews/` (desktop at 1440×900 @2x, phone at iPhone 13 size). `assets/og-image.jpg` is the 1200×630 card that shows up when the link is shared (Discord, X, iMessage…). Rebuild all of them after a design change, with the site served on port 8123:

```bash
python3 -m http.server 8123
```

```bash
node tools/make-previews-shots.js
```

## Style sheet

`style/STYLE.md` is the written style guide for everything I make (with a one-paragraph brief at the top for starting a new project). `style/tokens.css` is the drop-in tokens and pieces, and `style/demo.html` shows them all on one page.

## Commissions

`commissions.html` is the full commission sheet: what people ask for, what it costs, how paying works. Prices come from `assets/data/prices.js` like the rest of the site. `assets/commissions/sheet.png` is the same sheet as one image to post and pin in Discord; rebuild it with `node tools/make-commission-sheet.js` after changing a price or the payment rules (the rules live in `commissions.html` and in that script, so change both).

Seven of the service cards open like a dropdown with three levels each (native `<details>`, no JavaScript); level 1 uses the card's own price and levels 2 and 3 have their own keys in `prices.js`. `assets/commissions/big-jobs.png` is a separate image for the biggest jobs (hardware, full apps, iOS), quoted per project after a feasibility check; rebuild it with `node tools/make-big-jobs.js`. The five Discord cards are `tools/make-preview-cards.js`.

`assets/js/levels.js` adds the motion: opening a card knocks the other cards on its row off the screen sideways (transform only; the page clips horizontal overflow, so it can never scroll sideways), then the card widens and its levels become tabs (click one and the box swaps to that level). Closing runs it backwards. Without the script it is a plain dropdown. The animation plays even with reduced motion, since it only runs after a click. The big jobs and `mobile` have estimated "from" prices in `prices.js` like everything else.

The button at the bottom of the page ("I want to see EVERYTHING you can do") fades in 100 priced boxes from `assets/data/everything.js` (prices there are my estimates; edit them in that file). `assets/js/wall.js` lets you drag a box by its top tab, anywhere on the page: boxes it hits get knocked away and spring back, and nothing passes through anything. The commission cards have the same grip tab and physics. The button sits right under the commission cards.