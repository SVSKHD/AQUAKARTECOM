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

## Exceptions

- The assistant launcher's "Slide to ask" shimmer (`.aq-launch-text`) is
  animated gradient text on purpose: it shows the slide gesture. It stops
  under reduced motion.
- Seasonal festival data (`src/utils/festival.js`) keeps its colours; the
  header and footer render it as solid text.
- The Aqua home (`/`) keeps its sky backdrop, dark mode and workspace header;
  its light-mode ink, greys, accent and title read the shared tokens.

## Catalogue pages

Category, subcategory and product pages share `src/pageComponents/catalog/`:
`CollectionPage.jsx` (both collection routes), `ProductPage.jsx`, `ProductGallery.jsx`
(swipe, full-screen pinch/double-tap/wheel zoom) and `parts.jsx` (breadcrumbs, reveal,
segmented tabs, FAQ accordion, spec comparison, guide cards, product rail).

Content is derived, never invented:

- `src/utils/catalogContent.js` parses product description HTML into specs
  (`<li><h4>Label</h4><p>Value</p></li>`), notes (`<strong>Important:</strong>`), sections
  and installation/maintenance sentences; scores blogs by explicit backend relations
  (product > relatedProducts > subcategory > category) and ranks them by topic words.
- `src/utils/catalogPage.js` builds each page's navigation, guides, FAQs, comparison and
  complementary products on the server.
- `src/services/catalogIndex.js` caches the list endpoints (5 min) for `getServerSideProps`.

A section whose data is missing (warranty, videos, FAQs) is not rendered.

## 3D and AR on product pages

`src/components/ar/` + `src/utils/productAr.js`. Any product works without code
changes: the section appears when the API sends `product.ar` (staff approved the
model and switched it on in the CRM) and is absent otherwise.

- `ProductARSection`: server-rendered card "Will it fit in your space?" with the
  published size. Under the photos on phones, under the buy box on desktop.
- `ProductARViewer`: loaded on tap only (`@google/model-viewer` and three.js,
  about 300 KB gzipped, plus the model). Never import it statically.
- iPhone: the button opens AR Quick Look straight from the tap. Android: WebXR,
  then Scene Viewer. Desktop and unsupported phones: 3D view with an explanation.
- Scale is fixed everywhere. Placement comes from `product.ar.placement`, never
  from the category.
- `ar` on `<model-viewer>` must be `{true}`. React sets it as a property, where
  an empty string means off.
- `Permissions-Policy: camera=()` stays. This app never opens the camera itself:
  WebXR needs `xr-spatial-tracking` (allowed for our own origin by default), and
  Scene Viewer and Quick Look are separate apps. Confirm on real phones.
- Never promise that plumbing or installation will fit.

## Migration status

Status: Not started → Redesigned → Implemented → Tested → Verified.

| Surface                                             | Status      | Notes                                                                                                                                                                                           |
| --------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens + guard test                                 | Tested      | Guard covers palette, gradient text, radii, remote textures, glow blobs.                                                                                                                        |
| Header, footer, festival badge                      | Implemented | Indigo accents → emerald; badge is solid.                                                                                                                                                       |
| Page titles (21 pages incl. home)                   | Tested      | `.ak-title` / `--ak-title` everywhere.                                                                                                                                                          |
| Palette + radius sweeps                             | Tested      | 202 colour classes, 100+ radii.                                                                                                                                                                 |
| Product card                                        | Tested      | One card (`StoreProductCard` → showroom card + quick view) on shop, category, subcategory, product "similar", planner, blog, softeners page. `ProductCardTwo` and `RelatedProductCard` removed. |
| Ask launcher on phones                              | Tested      | Shrinks to the avatar on first scroll (80 px) or after 7 s.                                                                                                                                     |
| Aqua home (`/`)                                     | Implemented | Light theme on tokens, accent `#008b68` → `--ak-accent` (AA).                                                                                                                                   |
| Payment / invoice / knowledge / profile CSS modules | Implemented | Ink, greys and accent read tokens; gradient text removed.                                                                                                                                       |
| Dark surfaces                                       | Implemented | Contained cards only; compare hero converted.                                                                                                                                                   |
| Decorative glow blobs                               | Tested      | 38 removed.                                                                                                                                                                                     |
| Unknown-URL 404, signed-out dashboard               | Implemented |                                                                                                                                                                                                 |
| Real-device check (iOS Safari, Android Chrome)      | Not started | Needs a phone; sandbox only has desktop Chromium.                                                                                                                                               |
