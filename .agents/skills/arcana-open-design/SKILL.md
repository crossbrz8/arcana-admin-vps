---
name: arcana-open-design
description: Design and review new Arcana Control dashboard screens, operations workflows, and React Email invitations consistently using the local DESIGN.md and adapted Open Design guidance. Use for dashboard UI changes, visual QA, and email template work.
---

# Arcana Control design review

This is a project-local Agent Skill, not the Open Design runtime. Read the repository root `DESIGN.md` and the live CSS before proposing anything visual.

## Workflow

1. Identify the user task, roles, realm/environment and desired outcome. Inspect the current page and component patterns locally. Favor an incremental edit; respect prior approved designs and explicit prototype-only requests.
2. Choose the existing shell, typography, shadcn components and semantic colors documented in `DESIGN.md`. Use one dominant action and keep repeated UI aligned. Use only actual server data and clearly labeled fixtures; use an unavailable state for missing telemetry. Preserve staging/production separation.
3. For email work use the invitation section of `DESIGN.md`: a table-friendly responsive layout, one relevant CTA, clear validity, text fallback and no tracking pixels. Delivery is distinct from rendering, and authentication to the dashboard does not grant access to the admin's mailbox.
4. Preview the relevant page at desktop and mobile. Use dummy accounts and fictitious tokens. Check keyboard access, accessible names, contrast, wrapping, loading, empty, stale, validation, denied, success and failure scenarios. The email preview must remain readable without external assets.
5. Review five aspects: direction consistency, visual hierarchy, detail, functionality and meaningful refinement. Keep approved elements; list evidence-backed fixes and fast wins. Avoid unsupported metrics and claims of studio quality. Retest actual workflows and explicitly report unverified cases.
6. Update `DESIGN.md` only for approved system changes. Reuse patterns rather than creating parallel visual systems.

## Public source guidance

Project-specific adaptation of [Open Design](https://github.com/nexu-io/open-design), upstream repository license Apache-2.0 (some bundled material has separate licenses):
- [Dashboard template](https://github.com/nexu-io/open-design/blob/main/design-templates/dashboard/SKILL.md): use the existing design tokens, clear dashboard hierarchy and operational state coverage.
- [Email template](https://github.com/nexu-io/open-design/blob/main/design-templates/email-marketing/SKILL.md): focused content, one principal CTA and responsive reading width.
- [Critique template](https://github.com/nexu-io/open-design/blob/main/design-templates/critique/SKILL.md): five independent review dimensions and actionable recommendations.
- [Skill protocol](https://github.com/nexu-io/open-design/blob/main/docs/skills-protocol.md): Markdown-based agent guidance.

Read-only public reference inspection on 2026-12-23; this skill only adapts ideas, not executable scripts or upstream templates. Do not clone or run third-party apps, install an MCP or contact AI services merely to apply this local guidance. Never upload Arcana source, screenshots with real player data, API keys, admin identities, logs or invite secrets to external design services.
