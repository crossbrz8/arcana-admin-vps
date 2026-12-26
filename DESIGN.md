---
version: alpha
name: Arcana-Control-Supabase-Studio-Design
description: >-
  Arcana Control operations console adapted from VoltAgent/awesome-design-md's
  Supabase design language and Supabase Studio's dark neutral-charcoal system:
  pure neutral carbon surfaces (#121212 / #171717 / #1c1c1c), crisp 1px
  hairlines (#262626 / #2e2e2e), weight-500 engineered Inter display typography,
  JetBrains Mono technical metadata, tight 6px/8px developer geometry, and
  signature emerald (#3ecf8e / #006239) as the primary chromatic signal.

colors:
  primary: "#3ecf8e"
  primary-deep: "#24b47e"
  primary-studio-fill: "#006239"
  primary-studio-hover: "#057848"
  primary-soft: "#4ade80"
  on-primary: "#171717"
  on-primary-dark: "#fafafa"
  canvas: "#121212"
  surface-1: "#171717"
  surface-2: "#1c1c1c"
  surface-3: "#212121"
  surface-hover: "#242424"
  hairline-subtle: "#242424"
  hairline: "#2e2e2e"
  hairline-strong: "#3d3d3d"
  ink: "#ededed"
  ink-strong: "#fafafa"
  ink-secondary: "#a0a0a0"
  ink-mute: "#707070"
  ink-faint: "#525252"
  status-ok: "#3ecf8e"
  status-warn: "#f5a524"
  status-crit: "#f06a72"

typography:
  display-md:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: -0.025em
  heading-md:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: -0.015em
  body-sm:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 13.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  button-md:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: 0
  code:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, Monaco, Consolas, monospace"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 10px
  full: 9999px

spacing:
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
---

# Arcana Control · Design Contract (Supabase Studio Edition)

**Direction:** quietly technical, high-density dark operations studio for the Project Arcana game team. Adapted from `VoltAgent/awesome-design-md` (`supabase/DESIGN.md`) and Supabase Studio's dark interface architecture, combined with Emil Kowalski's interaction engineering rules (`emil-design-eng`, `apple-design`, `mobile-native`, `break-ui`).

## Visual & Interaction Principles

- **Neutral carbon surface ladder (zero blue/navy tint):** `#121212` canvas → `#171717` sidebar & primary cards → `#1c1c1c` elevated headers/strips → `#212121` active/hover.
- **Single chromatic signal:** Emerald (`#3ecf8e` signal / `#006239` dark-studio primary CTA fill with crisp emerald hairline border) is reserved for primary actions, live status, active indicators, and telemetry curves. Everything else stays monochrome greyscale.
- **Engineered weight-500 typography:** Inter loaded via `next/font/google` at weight `500` for display headings and KPI numbers (avoid heavy 700 headings); JetBrains Mono (`tabular-nums`) for account keys, latency, counts, timestamps, and JSON logs.
- **Technical radii:** `6px` for buttons, inputs, and segmented controls; `8px` for cards, panels, and table frames; `4px`–`6px` for compact status tags. No puffy pill buttons.
- **Structured panel chrome:** Data panels (charts, tables, logs) separate their title/toolbar strip from their body with a crisp `1px solid #242424` hairline divider.
- **Emil Kowalski motion & mobile craft:** explicit CSS transition properties (never `transition: all`), custom easing `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` and `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`, tactile `:active { transform: scale(0.97) }`, `@starting-style` drawer slide-in, `Escape` closes drawers, `@media (hover: hover) and (pointer: fine)` hover gating, `100dvh`, `16px` inputs on coarse pointers, `Intl.PluralRules("pt-BR")`, and `prefers-reduced-motion` / `prefers-reduced-transparency` fallbacks.

## Live operations, invite flow and safety

- Show the environment in plain text on every sensitive workflow. The tester invitation workflow is strictly for staging (Homologação), not production or admin staff access. Never imply that a visual badge is authorization; the server enforces roles and environment.
- Page hierarchy: title + short explanation, one primary action (“Convidar para teste”), then filters/list and secondary actions. Revoke in a confirmed secondary flow; communicate its consequences. Responsive table or list must preserve email identity, state, date/expiry and actions without horizontal page overflow.
- Model invite lifecycle (pending, accepted, expired, revoked) separately from transport (unconfigured, prepared, provider accepted, failed; delivered only with evidence). Display the server's authoritative expiry. Only mark an email sent when the provider confirms acceptance; draft/copy-link is not send confirmation.
- Show connected data and its freshness. Empty is not offline; unknown is not 0; pending is not accepted. Any preview/test fixture is visibly labeled and cannot appear as live metrics. Never synthesize player counts, currency, charts or operational logs.
- Show loading, empty, unavailable, stale, success, validation and denied states. Use text plus color/icons. Long names, missing data, 1/1000 entries, keyboard focus, reduced motion and mobile must remain usable. Do not expose secrets, full invitation tokens, unrelated personal data or private URLs in logs or previews.
- Preserve existing security controls, navigation, realm selection and workflows when polishing a single screen. No bulk sends by default; make recipient and intended environment explicit before a send/revoke.

## Invitation email

Single centered responsive column, approximately 600px, with the Arcana wordmark, dark ink / crisp accent, readable system-font fallback, short copy and one accessible entry CTA. Clearly identify it as a staging invitation, including the actual validity and intended recipient where appropriate. Include plain-text alternative and a fallback link; test with images blocked. Use React Email's table-friendly output and inline styles; no mandatory decorative image, tracking pixel, external font, JavaScript, CSS grid or SVG-dependent content. No actual invite token in examples or screenshots.

## Review gates (Gauntlet Loop)

Before delivery inspect the actual rendered screens at desktop (`1440×900`) and mobile (`390×844`) widths against the live Supabase reference bar via an independent fresh-context critic. Verify all unit tests, TypeScript, ESLint, Next.js build, and Vinext/Cloudflare build. Keep Arcana artifacts and account information private.
