# Fart Bubbles

- Keep Phaser rendering and input separate from the deterministic fixed-step model. Use the arc-length track and ordered chain; do not model chain bubbles as independent physics objects.
- Keep gameplay tuning in `src/game.ts`. Test changes to collision, insertion, or matching with `npm test`; run `npm run build` for type-checking and bundling.
- On Windows, `npm run installer` builds `release\FartBubbles-Setup.exe`. Installed games must open in a standalone Edge or Chrome app window with a dedicated profile, never a regular browser tab.
