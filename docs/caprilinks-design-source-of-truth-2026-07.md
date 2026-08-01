# CapriLinks Design Source of Truth - July 2026

> Status: official and locked for the CapriLinks public website, customer portal, and internal admin portal. Product claims and runtime behavior remain governed by [CapriLinks Product Source of Truth - July 2026](./caprilinks-product-source-of-truth-2026-07.md).

## 1. Authority and change control

The supplied `index 8(1).html` defines the official homepage composition and visual rhythm. It is a layout specification, not general inspiration. The supplied July 2026 logo identity board defines the official mark, wordmark, lockups, and compact variations. The exact board is archived at `docs/brand/caprilinks-logo-presentation-board.png` (`1448 × 1086`, SHA-256 `14ca0b58c29a38c74f7a9ad961360e2b3acc37e1ec0606e6fc75f14b41d4dc60`).

All active surfaces must use this system. Future visual work begins from this baseline and may refine it only through an explicit design decision. Visual changes must not alter routes, authentication, authorization, entitlements, data actions, form behavior, or backend contracts unless a separate product/engineering change authorizes that work.

## 2. Official logo assignments

The shared selector is `components/brand-logo.tsx`. Exact raster renderers live under `components/brand/`, and reusable static assets live under `public/brand/`.

| Identity-board number | Application use | Component variant |
|---|---|---|
| 01 Primary logo lockup | Login, signup, admin login, invitations, coming-soon screens, presentations, and other large standalone identity moments | `BrandLogo variant="primary"` via `CapriLinksPrimaryLogo` |
| 01 wordmark detail, founder-directed homepage exception | Homepage opening only: centered CAPRI/LINKS wordmark, gold rule and flare, and tagline; the repeated symbol is intentionally omitted because it occupies the header | Semantic text and CSS in `app/page.tsx` and `app/home.module.css` |
| 02 Horizontal lockup | Non-home public navigation, public footer, the compact onboarding header, customer/admin desktop sidebars, and portal drawer headers | `BrandLogo variant="horizontal"` or `CapriLinksHorizontalLogo` |
| 03 Standalone icon | Homepage navigation, customer/admin mobile headers, favicons, compact controls, and app surfaces | `BrandLogo variant="symbol"` via `CapriLinksSymbolLogo` |
| 04 Monochrome versions | One-color print, embossing, engraving, or accessibility-constrained external production only | Not rendered on the black website or portal canvases |

The horizontal lockup must render `public/brand/caprilinks-horizontal-lockup-v1.png` directly through `components/brand/CapriLinksHorizontalLogo.tsx`. The approved source file is PNG, `626 × 220`, and has SHA-256 `6957b51dea76f808a44c8c299f3297508374a64761ef1b23d33a10092752946d`. The source asset must remain unchanged and must never be redrawn, filtered, stretched, or enlarged beyond 626 CSS pixels. Its `navigation` presentation uses a presentation-layer crop of the baked outer black canvas (`x: 20–590`, `y: 40–170`) so the monogram, vertical divider, wordmark, and tagline read at professional navigation scale. This crop does not modify the PNG; the full presentation remains available through the component's `full` mode. The homepage header is the deliberate exception: it uses only the official standalone symbol.

The standalone mark is the founder-supplied `public/brand/caprilinks-symbol-official.png` (`184 × 199`, transparent PNG, SHA-256 `c7a40c7d46b4f6fecf38115677adcc04f7a8f7f2e9df443750895f585617a486`). It must be rendered directly through `components/brand/CapriLinksSymbolLogo.tsx`; it must not be traced into SVG, recolored, filtered, restyled, or reconstructed from paths.

The corporate tagline is **CONNECTIONS THAT ELEVATE**. It belongs to the formal brand lockup. The homepage category-led offer is **AI WORKERS FOR CUSTOMER CALLS, MESSAGES, AND FOLLOW-THROUGH.** The supporting product definition names the Standard, Pro, and Pro+ coverage levels and makes clear that every Worker is configured for the business, tested, and customer-approved before go-live. The category remains managed AI Workers built around the approved rules and operating context of the business. The product category must never be reduced to a small eyebrow while the headline describes only an abstract problem.

Every `BrandLogo` call must state its variant explicitly so a compact header cannot silently inherit a large presentation mark, or vice versa. Routes already wrapped by a shared public or portal shell inherit the shell assignment and must not add a second page-level logo.

Do not use the deprecated `public/images/caprilinks-logo-mark.png` on active surfaces. The earlier reconstructed SVG files under `public/brand/` are also archival and must not be used by an active page, component, layout, or metadata definition. Do not improvise a new monogram, recolor the mark outside the approved tones, stretch it, add unapproved effects, or separate the lockup elements into a different composition.

## 3. Core tokens

| Token | Value | Role |
|---|---:|---|
| Background | `#000000` | Shared public, authentication, customer portal, and admin portal canvas |
| Panel | `#0B0B09` | Cards and inset surfaces |
| Raised panel | `#12110E` | Featured or selected surfaces |
| Soft panel | `#181713` | Hover and secondary layers |
| Primary text | `#F5F5F1` | Headings and high-priority content |
| Muted text | `#A29F98` | Body copy and descriptions |
| Dim text | `#716D66` | Metadata and numbering |
| Gold | `#D8B15D` | Brand accent and active state |
| Gold highlight | `#EFD18D` | Hover, focus, and premium highlight |
| Border | `#232323` | Structural separators |
| Strong border | `#35312C` | Inputs, featured edges, controls |

Gold is controlled punctuation, not a page fill. The dominant experience is true black, neutral near-black panels, warm white, and deliberate negative space. The homepage, the rest of the public website, authentication and setup, and both portals share the true `#000000` canvas with no radial color atmosphere. Neutral near-black is reserved for card and control separation.

One controlled radius system applies everywhere, expressed as CSS variables so a future change is a token edit, not a page-by-page search:

| Radius token | Value | Applies to |
|---|---:|---|
| Chip | `0.5rem` | Badges, chips, tags, small status pills |
| Control | `1rem` | Buttons, inputs, selects, dropdown-menu/tooltip/popover panels |
| Surface | `1.5rem` | Cards, panels, table containers |
| Overlay | `1.75rem` | Modals, dialogs, drawers, sheets |

`rounded-full` is reserved for avatars, status dots, and switch/toggle tracks only — never buttons, badges, or cards.

## 4. Typography and composition

- Use a modern sans-serif system stack with confident, tightly tracked display typography.
- Major public headings are uppercase, oversized, and compact in line height.
- Portal headings use the same family at practical application scale.
- Use thin rules, numbered rows, split layouts, and generous spacing instead of generic card grids wherever the reference uses editorial structure.
- Controls use clear focus rings, adequate targets, and rounded or pill geometry appropriate to their context.
- Motion must respect `prefers-reduced-motion`.
- Every non-home public page inherits the homepage's centered opening hierarchy, true-black section canvas, warm-white serif display scale, controlled gold eyebrow, generous section rhythm, and near-black rounded surfaces. Existing page wording and route behavior remain unchanged.
- Authentication, invitations, setup, customer pages, and admin pages use the same visual family at the density appropriate to their job: large brand moments at entry, practical editorial headings in application views, and one clear primary action per screen.

## 5. Locked homepage hierarchy

> **Founder-approved AI Worker clarity revision, July 23, 2026.** This sequence supersedes the former problem-only recognition hierarchy. The visual identity remains premium and editorial; the AI Worker product category, customer communication responsibilities, truthful demonstration, commercial clarity, and approval control now receive the highest attention.

The public homepage sequence is:

1. Sticky navigation using the official standalone `CL` symbol and real application links.
2. A centered, spacious opening that reconstructs the Primary Lockup wordmark, divider flare, and tagline without repeating its symbol, followed by the explicit managed-AI-Worker offer, commercial action, and key buying facts. No right-side experience panel appears in the opening.
3. A plain-language **What you are buying** strip naming the Call Intake Specialist, AI Receptionist, and scoped Pro+ workforce with their communication responsibilities and human boundaries.
4. Split Business AI Profile section explaining how the AI Workers are managed, plus a compact eligibility, channel, system, and activation-fit band.
5. Standard, Pro, and Pro+ AI Worker package comparison using centralized catalog data, visible setup fees, per-location framing, primary limitation, and nonnumeric usage/overage disclosure.
6. The canonical seven-stage public journey: Choose, Experience, Account, Business Setup, Review/Test, Approve, and Go Live.
7. Essential purchase-anxiety FAQ.
8. Oversized final call to action with the same **Compare AI Worker Packages** action.
9. Structured footer using compact logo 02, real navigation, and legal routes.

Homepage geometry is also locked: the product definition and primary package action remain above the fold at desktop and mobile review widths; the Business AI Profile area is a paired rounded-card composition; package cards remain separate with consistent gaps; section headings are centered and oversized on wide screens; and generous vertical negative space preserves the premium editorial rhythm. The illustrative experience must be materially shorter and easier to understand on mobile than the former five-column Worker-system map.

Copy must remain consistent with implemented product boundaries. Standard is missed-call intake. Pro adds approved live reception/intake/qualification/handoff support without claiming an unverified transfer. Pro+ remains scoped and contact-gated. The experience is a bounded illustration, not customer evidence or a live production result. A visual treatment never authorizes an unavailable capability.

## 6. Portal system

Customer and admin portals share the same canvas, panel, border, typography, logo, button, input, badge, table, and active-state language.

- Desktop uses a fixed charcoal sidebar with logo 02.
- Mobile uses a compact logo 03 header and an explicit drawer.
- Current navigation items, capability filtering, workspace switching, notifications, logout, and all destination URLs remain unchanged.
- Active navigation uses restrained gold, not a separate color theme.
- Customer and admin status indicators use restrained icon, label, and border treatments, never bright filled semantic colors: success in soft-white with a check icon and no color fill, attention in gold with a triangle icon, and blocked or error states in a muted warm tone with an octagon icon.
- The portal canvas is the same flat true black used by the public website; no decorative gradients appear on any primary page canvas.
- Buttons follow one hierarchy: primary (gold fill, used sparingly) for the one main action per screen, secondary (dark surface, bordered) for supporting actions, and quiet (text/icon only) for low-emphasis controls. A destructive action uses the muted-rust destructive tone, never bright red, and requires confirmation before it runs.
- Tables may scroll horizontally on compact screens; the page itself must not introduce horizontal overflow.

## 7. Responsive and accessibility requirements

Review the system at 1536, 1440, 1280, 1024, 768, 430, and 390 CSS pixels. Public navigation and both portal sidebars become compact drawers at the appropriate breakpoint. Content order remains meaningful without the desktop grid.

Every interactive element requires a keyboard-visible focus state. Tabs must retain ARIA state and keyboard navigation. Drawers require labeled open/close controls. Text and controls must maintain readable contrast. The site must honor reduced motion and must not use placeholder `href="#"` links.

## 8. Verification and maintenance

Every visual change should pass TypeScript, ESLint, application tests, production build, and relevant browser journeys. Capture homepage desktop/tablet/mobile screenshots and representative customer/admin portal screenshots for material system changes. Verify real links, forms, auth boundaries, current-route states, compact drawers, and absence of horizontal page overflow.

This document and the product source of truth must be updated together when a design decision affects public claims, package presentation, identity assignment, or application-wide components.
