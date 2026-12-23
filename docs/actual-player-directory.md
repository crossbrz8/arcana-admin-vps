# Playable-world player directory

Owner/moderator only. The Players page has a default playable staging directory, a separately labelled official directory, and an explicit QA administrative view. It does not attach a stage directory row to QA mutation controls. The read-only route only returns environment, count of registered accounts (including no-character accounts), bounded player names/pseudonyms/status/level/map and a page watermark. No email, raw account identifier, credentials or registration timestamp. A verified zero is distinct from unavailable. Production is deliberately disconnected.

## Approved staging configuration

Game runtime: separately generated `ARCANA_DIRECTORY_TOKEN` and stable server-only `ARCANA_DIRECTORY_IDENTITY_KEY`. Admin runtime: `STAGING_DIRECTORY_TOKEN` matching the game bearer. The committed closed Worker config routes `ARCANA_STAGE_DIRECTORY` only to `project-arcana-test`; no official binding is provisioned. Do not share the directory credential with general admin, presence, invitation, OAuth or identity secrets. Read-only directory refs cannot be used for writes.

After separate explicit approval for an official release, an equivalent **different** production bearer and identity key can be provisioned on the production game, and `ARCANA_PROD_DIRECTORY` may be bound to `project-arcana-online` with its own `PRODUCTION_DIRECTORY_TOKEN`. Until then, unavailable is the correct state.

Query rules: at most 50 rows, offset ceiling 10000 with a prompt to refine the literal name prefix search, optional online/offline/reconnecting/connected filter. No continuous polling of account counts; use the explicit refresh button or search/page change. The exact configured staging CI smoke account is excluded by the playable game; a legitimate active CI account may briefly count on the distinct presence cards. The directory does not show invitation recipients or treat email invitation as a registration.

Test locally: `node --test test/player-directory.test.mjs` and `npm run build:vinext`, then `node test/player-directory-browser.mjs` with local Chrome. No real player data or live deployment.
