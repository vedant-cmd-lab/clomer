# School Sports League '27 — clone notes

Source: https://www.schoolsportsleague.org/ (captured 30 November 2026).

## Route map

| Source | Local route | Owned by |
| --- | --- | --- |
| `/` (`index.html`) | `/` | `src/app/page.tsx` → `src/components/sites/ssl/SslPage.tsx` |
| `/school-entry.html`, `/school-entry.html#faq` | not cloned | links point to the live site (`ENTRY_URL`, `FAQ_URL` in `data.ts`) |

## How the source is built

A static page (`index.html`, `styles.css`, `app.js`) with GSAP 3.13 + ScrollTrigger + SplitText and Lenis smooth
scrolling (`lerp 0.09`, `wheelMultiplier 0.8`). An inline head script adds `js-motion cover-on` to `<html>` unless the
visitor prefers reduced motion; without it the page renders as plain content.

## Files

- `src/app/ssl.css` — the source stylesheet, unchanged apart from asset URLs (`/sites/ssl/assets/…`) and the font
  variable. It is unlayered, so it wins over the template's Tailwind base layer.
- `src/app/layout.tsx` — Inter 400–900 via `next/font`, metadata, and the motion-flag head script.
- `src/components/sites/ssl/data.ts` — all copy: sports, menu, scoreboard, cards, baton parts, athletes, medals.
- `src/components/sites/ssl/SslPage.tsx` — the markup, one component per section.
- `src/components/sites/ssl/SslMotion.tsx` — `app.js` ported to a client effect (GSAP/Lenis from npm), with cleanup.
- `public/sites/ssl/assets/` — every image, the logo SVG/PNG, favicons and the hero film, downloaded from `/assets/`.

## Sections and behaviour

1. Opening — the film plays inside the SSL logo mask, which scales ×34 through the pillar; then the headline rises.
   Shorter on repeat visits in the same session (`sessionStorage["ssl-started"]`). Film runs at 0.55× and pauses off screen.
2. Days — court lines draw on scroll; scoreboard counts up.
3. Sports — 10 lanes; desktop: colour sweep + a cursor-following photo; phones: photo cards that wipe open.
4. The rule — red pen ring around "marks" and strike through "games".
5. Sports = education — three cards; phones pin the section and slide the cards sideways.
6. Home ground, 7. Invitation pass (straightens, counts 1→50), 8. Baton (pinned, five labelled parts),
9. They started young (endless roll, arrows, hover pauses), 10. Tokyo medals (count to 7, podium, tap to lift),
11. Host, 12. Closing. A flying baton crosses from the hero to "choose your game". A phone register bar shows
    between the hero and the closing, except over the baton.
- Menu (full-screen turf panel), anchor links via Lenis, credits sheet (`<dialog>`, closes on outside click/swipe/Esc).

## Verification

Desktop 1440×900 and mobile 390×844, wheel-scrolled one screen at a time: same document height as the source
(10,365 / 12,425 px), 0.00% pixel difference on every frame except those showing the hero film or the auto-rolling
athlete row (time-driven). Menu, lane hover, medal tap, carousel arrows, credits sheet and reduced-motion produce the
same results on both. See `docs/design-references/ssl/` (`src-*` source, `loc-*` clone, `cmp-*` side-by-side states).
