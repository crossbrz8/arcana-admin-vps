# Arcana Control · Design contract

**Direction:** quiet editorial operations UI for the game team. Preserve the dark, warm-gold Aurelion identity. This is an administration tool, not the in-game fantasy HUD; clarity, density and safety take priority over decoration.

## Source of truth

This document records the existing theme at `70118b3`, not a new theme. Read the current CSS before changing UI; if the code changes intentionally, update this contract in the same change.

| Role | Existing token/value |
| --- | --- |
| Canvas / foreground | `--background` #0c0e13 / `--foreground` #e8e9ee |
| Cards / popovers | `--card` #11141b / `--popover` #151821; existing `.panel` surface #12151d |
| Primary action | `--primary` #d4bc8a / `--primary-foreground` #1a1510 |
| Secondary / muted | `--secondary` #20242e / `--muted` #1a1e27 / `--muted-foreground` #89909f |
| Borders, input, focus | `--border` #252936 / `--input` #292e3a / `--ring` #c2a978 |
| Error/destructive | `--destructive` #ef777e |
| Live status | `.status-online` #83c8a9; `.status-offline` #97a0b0; `.lc-status.warning` #e7c68e; `.lc-status.critical` #efabb4 |
| Radius | `--radius` .65rem; existing panels 9px |

- Source: `src/app/admin-theme.css` (theme and shell), `globals.css` (shadcn token mapping), `live-control.css` and `studio.css` (operational components).
- Typography: Inter with system sans fallback, 13px body, 32px page heading, 30px KPI values; tabular numerals for metrics, timestamps and balances. Respect existing PT-BR UI, PT-BR/EN emails.
- Shell: 248px sticky sidebar (220px at ≤1120px), 66px top bar, main area max 1570px. Cards use 20px padding and 14px KPI gaps; 4→2 columns at 900px; fixed mobile navigation panel ≤680px. Preserve page chrome and reuse the existing `panel`, `panel-head`, `metrics-grid`, `table-scroll`, `lc-state` and shadcn components.
- Gold primarily communicates selection/primary action. Do not add another ornamental palette, prominent gradients, gratuitous glass effects or repeated hero sections. Use existing Lucide icons with readable labels and visible keyboard focus.

## Live operations, invite flow and safety

- Show the environment in plain text on every sensitive workflow. The tester invitation workflow is strictly for staging (Homologação), not production or admin staff access. Never imply that a visual badge is authorization; the server enforces roles and environment.
- Page hierarchy: title + short explanation, one primary action (“Convidar para teste”), then filters/list and secondary actions. Revoke in a confirmed secondary flow; communicate its consequences. Responsive table or list must preserve email identity, state, date/expiry and actions without horizontal page overflow.
- Model invite lifecycle (pending, accepted, expired, revoked) separately from transport (unconfigured, prepared, provider accepted, failed; delivered only with evidence). Display the server's authoritative expiry. Only mark an email sent when the provider confirms acceptance; draft/copy-link is not send confirmation.
- Show connected data and its freshness. Empty is not offline; unknown is not 0; pending is not accepted. Any preview/test fixture is visibly labeled and cannot appear as live metrics. Never synthesize player counts, currency, charts or operational logs.
- Show loading, empty, unavailable, stale, success, validation and denied states. Use text plus color/icons. Long names, missing data, 1/1000 entries, keyboard focus, reduced motion and mobile must remain usable. Do not expose secrets, full invitation tokens, unrelated personal data or private URLs in logs or previews.
- Preserve existing security controls, navigation, realm selection and workflows when polishing a single screen. No bulk sends by default; make recipient and intended environment explicit before a send/revoke.

## Invitation email

Single centered responsive column, approximately 600px, with the Arcana wordmark, dark ink / warm gold accents, readable system-font fallback, short copy and one accessible entry CTA. Clearly identify it as a staging invitation, including the actual validity and intended recipient where appropriate. Include plain-text alternative and a fallback link; test with images blocked. Use React Email's table-friendly output and inline styles; no mandatory decorative image, tracking pixel, external font, JavaScript, CSS grid or SVG-dependent content. No actual invite token in examples or screenshots.

## Review gates

Before delivery inspect the actual screen at desktop and mobile widths with synthetic data or local-only screenshots. Check five dimensions independently: consistency with this direction, hierarchy, detail/alignment, task functionality, and meaningful refinement (not novelty for its own sake). Record evidence, what stays, what gets fixed, and small high-impact improvements. Verify task behavior and error states locally; flag anything not verified rather than assigning an unsupported quality score.

## Design references and provenance

Adapted from the public [Open Design](https://github.com/nexu-io/open-design) documentation: [dashboard](https://github.com/nexu-io/open-design/blob/main/design-templates/dashboard/SKILL.md), [email](https://github.com/nexu-io/open-design/blob/main/design-templates/email-marketing/SKILL.md), [critique](https://github.com/nexu-io/open-design/blob/main/design-templates/critique/SKILL.md), and [skills protocol](https://github.com/nexu-io/open-design/blob/main/docs/skills-protocol.md) (consulted 2026-12-23). Upstream repository is Apache-2.0; bundled components may have separate licenses. These project-specific notes are paraphrased guidance, not vendored templates or a copied design system. No Open Design service, MCP, installer or external model provider is required. Keep Arcana artifacts and account information private.
