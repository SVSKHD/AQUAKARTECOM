# Aquakart design system

One set of tokens for the whole storefront. Source files win when this page
differs.

- Tokens: `src/styles/tokens.css` (loaded by `src/styles/globals.css` for the
  Pages Router and by `src/app/layout.tsx` for the App Router).
- Tailwind utilities for tokens and the page primitives (`.ak-container`,
  `.ak-title`…): `src/styles/globals.css`.
- Guard test: `src/styles/designSystem.test.js` fails on off-palette colours,
  gradient text, one-off radii and remote textures.

## Rules

| Area           | Rule                                                                                                                                                                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour         | Neutrals: slate / `--ak-ink*`. Accent: emerald / `--ak-accent*`. Errors: rose. Warnings: amber. No indigo, purple, violet or fuchsia.                                                                                                                                           |
| Text           | No gradient text. Accent words in a title use `.ak-title-accent` (solid).                                                                                                                                                                                                       |
| Page title     | Every page `h1` uses `.ak-title` (Bricolage, 30 → 44 px, weight 600). Narrow columns may cap size with a utility (blog article: `lg:text-[2rem]`).                                                                                                                              |
| Other type     | `.ak-section-title`, `.ak-eyebrow`, `.ak-lede`. Body: Plus Jakarta Sans.                                                                                                                                                                                                        |
| Container      | 1280 px content (`max-w-7xl` / `.ak-container`), gutters 16 / 24 / 32 px. Reading pages may narrow to 768 px.                                                                                                                                                                   |
| Radius         | Pills `rounded-full`; chips `rounded-xl`; fields `rounded-2xl`; cards `rounded-3xl`; sheets `rounded-ak-sheet` (28 px). No arbitrary values.                                                                                                                                    |
| Primary button | Ink pill (`bg-slate-950 text-white`, hover emerald-800). Secondary: outlined pill.                                                                                                                                                                                              |
| Depth          | `--ak-shadow-1/2/3`. Glass only on the floating header, bottom nav and sheets; never layered blur on scrolling content.                                                                                                                                                         |
| Motion         | `--ak-ease-out` for UI, `--ak-ease-sheet` for drawers; press 140 ms, reveal 220 ms, panel 360 ms. Springs: stiffness 280–420, damping 26–42. Every animation has a reduced-motion path. Never move the page when an overlay opens (see `src/utils/scrollLock.js`, `AquaSheet`). |

## Shell

| Router              | Shell                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages Router        | `AquaLayout` (`src/components/Layout/Layout.js`): floating header, page canvas, footer, mobile bottom nav, cart/saved sheets. Every customer page uses it, including the signed-out dashboard. |
| Signed-in dashboard | Its own sidebar / mobile nav (`src/pageComponents/userDasboard/layout`).                                                                                                                       |
| App Router          | `/` (Aqua workspace, own theme in `aqua.css`), `/payment-return`, and `not-found.tsx` (all unknown URLs).                                                                                      |

## Migration status

Status: Not started → Redesigned → Implemented → Tested → Verified.

| Surface                                         | Status      | Notes                                                                  |
| ----------------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| Tokens + guard test                             | Tested      |                                                                        |
| Header, footer, festival badge                  | Implemented | Indigo accents → emerald; badge is solid, no gradient text.            |
| Page titles (20 pages)                          | Tested      | `.ak-title` everywhere.                                                |
| Palette sweep (33 files)                        | Tested      | 202 indigo/purple/violet classes → emerald.                            |
| Radius sweep                                    | Tested      | 100+ arbitrary radii → scale.                                          |
| Shop showroom                                   | Implemented | Ivory/gold palette mapped onto shared tokens; 1280 container.          |
| Unknown-URL 404                                 | Implemented | Was Next's unstyled default.                                           |
| Signed-out dashboard                            | Implemented | Now inside the storefront shell.                                       |
| Aqua home (`/`)                                 | Not started | Separate theme (`aqua.css`, light/dark); align header and accent next. |
| Payment / invoice pages (CSS modules)           | Not started | Titles use tokens; surfaces still module-specific.                     |
| Product cards (`ProductCardTwo`, showroom card) | Not started | Two card designs still exist.                                          |
| Dark hero blocks (compare, planner)             | Not started | Decide one dark-surface pattern.                                       |
