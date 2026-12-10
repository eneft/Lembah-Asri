# Studio data releases

This Worker serves the active release to the existing GitHub Pages game. The game keeps its bundled state when the API is offline or the data is invalid. A release updates a version pointer and retains the last state for rollback; it does not trigger GitHub Actions.

The owner confirms writes on the hosting origin using ChatGPT sign-in. Configure `PUBLISH_OWNER_EMAIL` as a hosting secret. The public route is read-only and returns only the active snapshot. Keep authentication headers managed by the hosting platform. Never expose the email, a GitHub credential, or a bearer token in the game bundle.

Terrain paint and contour, layout, vertical offsets, duplicates of bundled props, and player rotation clips are supported; The signed-in owner can replace an object or add a self-contained GLB (8 MiB per asset; up to 12 unique assets and 32 MiB per release). Uploads are keyed by SHA-256 in the STUDIO_MODELS R2 binding and only active snapshot references can be read publicly. Staged uploads stay private, including when publishing fails. Rollback keeps model references intact. FBX scene drafts stay local. New code/gameplay still uses GitHub Pages normally.

For local verification run `npm run build && npm test` in this directory. Run `node scripts/check-direct-studio-publish.mjs` from `web/` after both builds. The browser test intercepts network requests and uses an in-memory database; it never writes to production.
