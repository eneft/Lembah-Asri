# Studio data releases

This Worker serves the active release to the existing GitHub Pages game. The game keeps its bundled state when the API is offline or the data is invalid. A release updates a version pointer and retains the last state for rollback; it does not trigger GitHub Actions.

The owner confirms writes on the hosting origin using ChatGPT sign-in. Configure `PUBLISH_OWNER_EMAIL` as a hosting secret. The public route is read-only and returns only the active snapshot. Keep authentication headers managed by the hosting platform. Never expose the email, a GitHub credential, or a bearer token in the game bundle.

Terrain paint and contour, layout, vertical offsets, duplicates of bundled props, and player rotation clips are supported; GLB/FBX replacements for scene props are not part of this data format. The editor rejects those drafts instead of silently changing them. New code/gameplay still uses GitHub Pages normally.

For local verification run `npm run build && npm test` in this directory. Run `node scripts/check-direct-studio-publish.mjs` from `web/` after both builds. The browser test intercepts network requests and uses an in-memory database; it never writes to production.
