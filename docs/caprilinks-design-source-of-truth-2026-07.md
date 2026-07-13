# CapriLinks Design Source of Truth - July 2026

> Status: official and locked for the CapriLinks public website, customer portal, and internal admin portal. Product claims and runtime behavior remain governed by [CapriLinks Product Source of Truth - July 2026](./caprilinks-product-source-of-truth-2026-07.md).

## 1. Authority and change control

The supplied `index 8(1).html` defines the official homepage composition and visual rhythm. It is a layout specification, not general inspiration. The supplied July 2026 logo identity board defines the official mark, wordmark, lockups, and compact variations.

All active surfaces must use this system. Future visual work begins from this baseline and may refine it only through an explicit design decision. Visual changes must not alter routes, authentication, authorization, entitlements, data actions, form behavior, or backend contracts unless a separate product/engineering change authorizes that work.

## 2. Official logo assignments

The shared implementation is `components/caprilinks-logo.tsx`. Reusable static assets live under `public/brand/`.

| Identity-board number | Application use | Component variant |
|---|---|---|
| 01 Primary logo lockup | Presentations, formal identity panels, and large standalone brand moments | `primary` |
| 02 Horizontal lockup | Public navigation/footer, customer portal sidebar, admin portal sidebar, authentication headers | `horizontal` |
| 03 Icon variations | Mobile headers, favicons, compact controls, app surfaces | `minimal`, `app-icon`, `filled-icon`, `outline-icon`, or `circle-icon` |
| 05 Monochrome versions | Single-color production constraints only | `monochrome` with white, gray, or black tone |

The homepage navigation is a locked raster placement. It must render `public/brand/caprilinks-horizontal-lockup-v1.png` directly through `components/brand/CapriLinksHorizontalLogo.tsx`. The approved source file is PNG, `626 × 220`, and has SHA-256 `6957b51dea76f808a44c8c299f3297508374a64761ef1b23d33a10092752946d`. The source asset must remain unchanged and must never be redrawn, filtered, stretched, or enlarged beyond 626 CSS pixels. In the homepage navigation only, the component uses a presentation-layer crop of the baked outer black canvas (`x: 20–590`, `y: 40–170`) so the monogram, vertical divider, wordmark, and tagline read at professional header scale. This crop does not modify the PNG; the full presentation remains available through the component's `full` mode.

The corporate tagline is **CONNECTIONS THAT ELEVATE**. It belongs to the formal brand lockup. The homepage product message is **AI WORKERS BUILT AROUND HOW YOUR BUSINESS RUNS.** These phrases have distinct jobs and must not be substituted for one another.

Do not use the deprecated `public/images/caprilinks-logo-mark.png` on active surfaces. Do not improvise a new monogram, recolor the mark outside the approved tones, stretch it, add unapproved effects, or separate the lockup elements into a different composition.

## 3. Core tokens

| Token | Value | Role |
|---|---:|---|
| Background | `#060606` | Primary canvas |
| Panel | `#0D0D0D` | Cards and inset surfaces |
| Raised panel | `#111111` | Featured or selected surfaces |
| Soft panel | `#161616` | Hover and secondary layers |
| Primary text | `#F5F5F1` | Headings and high-priority content |
| Muted text | `#A29F98` | Body copy and descriptions |
| Dim text | `#716D66` | Metadata and numbering |
| Gold | `#D8B15D` | Brand accent and active state |
| Gold highlight | `#EFD18D` | Hover, focus, and premium highlight |
| Border | `#232323` | Structural separators |
| Strong border | `#35312C` | Inputs, featured edges, controls |

Gold is controlled punctuation, not a page fill. The dominant experience is black, charcoal, warm white, and deliberate negative space. Gradients are limited to subtle brand-metal rendering, soft radial atmosphere, and restrained separator accents.

## 4. Typography and composition

- Use a modern sans-serif system stack with confident, tightly tracked display typography.
- Major public headings are uppercase, oversized, and compact in line height.
- Portal headings use the same family at practical application scale.
- Use thin rules, numbered rows, split layouts, and generous spacing instead of generic card grids wherever the reference uses editorial structure.
- Controls use clear focus rings, adequate targets, and rounded or pill geometry appropriate to their context.
- Motion must respect `prefers-reduced-motion`.

## 5. Locked homepage hierarchy

The public homepage sequence is:

1. Sticky navigation using logo 02 and real application links.
2. Two-column hero with the product message and Worker System explorer.
3. Four-outcome strip: Customer access, Lead handling, Follow-through, Operations.
4. Numbered solution rows: 01 Access, 02 Growth, 03 Follow-through, 04 Operations.
5. Split Business AI Profile section with Grounded, Controlled, Connected, and Available principles.
6. Standard, Pro, and Pro+ package comparison using centralized catalog data.
7. Oversized final call to action.
8. Structured footer using compact logo 02, real navigation, and legal routes.

Homepage geometry is also locked: solution modules use independent rounded shells rather than square table rows; the Business AI Profile area is a paired rounded-card composition; package cards remain separate with consistent gaps; section headings are centered and oversized; and the reference's generous vertical negative space must not be compressed to make the page shorter.

Copy must remain consistent with implemented product boundaries. Standard is missed-call intake. Pro adds approved live reception/intake/qualification/handoff support. Pro+ remains scoped and contact-gated. A visual treatment never authorizes an unavailable capability.

## 6. Portal system

Customer and admin portals share the same canvas, panel, border, typography, logo, button, input, badge, table, and active-state language.

- Desktop uses a fixed charcoal sidebar with logo 02.
- Mobile uses a compact logo 03 header and an explicit drawer.
- Current navigation items, capability filtering, workspace switching, notifications, logout, and all destination URLs remain unchanged.
- Active navigation uses restrained gold, not a separate color theme.
- Customer and admin data retain their semantic success, warning, and danger colors on dark translucent surfaces.
- Tables may scroll horizontally on compact screens; the page itself must not introduce horizontal overflow.

## 7. Responsive and accessibility requirements

Review the system at 1536, 1440, 1280, 1024, 768, 430, and 390 CSS pixels. Public navigation and both portal sidebars become compact drawers at the appropriate breakpoint. Content order remains meaningful without the desktop grid.

Every interactive element requires a keyboard-visible focus state. Tabs must retain ARIA state and keyboard navigation. Drawers require labeled open/close controls. Text and controls must maintain readable contrast. The site must honor reduced motion and must not use placeholder `href="#"` links.

## 8. Verification and maintenance

Every visual change should pass TypeScript, ESLint, application tests, production build, and relevant browser journeys. Capture homepage desktop/tablet/mobile screenshots and representative customer/admin portal screenshots for material system changes. Verify real links, forms, auth boundaries, current-route states, compact drawers, and absence of horizontal page overflow.

This document and the product source of truth must be updated together when a design decision affects public claims, package presentation, identity assignment, or application-wide components.
