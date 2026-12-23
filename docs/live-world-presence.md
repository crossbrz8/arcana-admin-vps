# Presence from playable worlds

The existing administrative QA backend is isolated from both playable staging and the official game. Existing account data, logs and commands remain scoped to that administrative backend. The new overview and online sessions cards explicitly label each playable environment and show only verified current counts. Missing, mismatched, stale or unreachable data displays unavailable, not zero.

## Private deployment configuration (not provisioned by this change)

Use the game's dedicated internal presence endpoint in a separately approved release. In the admin Worker configure service bindings:

| Binding | Target | Scoped secret in this Admin Worker |
|---|---|---|
| ARCANA_STAGE_PRESENCE | project-arcana-test | STAGING_PRESENCE_TOKEN |
| ARCANA_PROD_PRESENCE | project-arcana-online | PRODUCTION_PRESENCE_TOKEN |

Each target game uses its own matching ARCANA_PRESENCE_TOKEN. Secrets must be independently generated, separated from invite/admin/identity/OAuth keys, and never published or checked into Git. A shared key between environments is rejected. Never use ARCANA_GAME or ARCANA_BETA as a fallback, never make requests via a configurable public URL. Use only the test binding after its owner-approved staging release; production remains unavailable until its own approved official release/recovery gates and explicit binding authorization.

The browser receives only `{staging,production}` with environment, live/unavailable, online, capacity and observedAt. It does not receive tokens, service binding names, account identifiers, or player details. This is a read-only endpoint available to owner, moderator and analyst. It refreshes while visible; timeouts and stale/malformed responses are discarded. A zero count is shown only after a successful current observation.

Run `node --test test/world-presence.test.mjs` for transport fixtures. No production configuration or deployment is performed by these tests.
