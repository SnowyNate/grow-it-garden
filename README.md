# Grow It! Garden

A cozy pixel-art single-screen **hydroponics simulator** built with plain HTML, CSS, and vanilla JavaScript — zero build tools required.

## Features
- **Single-Screen 2×2 Conservatory:** Manage up to 4 hydroponic bays simultaneously (**Tabletop**, **DWC**, **NFT**, **Wall Garden**) with no scrolling on desktop.
- **Real-World Crop Targets:** Butterhead Lettuce, Sweet Basil, Spinach, Strawberries, and Cherry Tomatoes with accurate pH, EC (mS/cm), and LED light requirements.
- **Endless Daily Quota & Shop:** 60-second days with exponentially scaling quotas, finite consumable supplies, seed packs, unlockable bays, and permanent upgrades (Auto-pH Doser, Full-Spectrum LEDs, Bigger Reservoirs, Inline Pump Filters, Water Chiller, Backup Battery).
- **Overgrowth & Carry-Over:** Harvest crops while **Ripe** for full value before they bolt! Surviving plants carry over cleanly into the next day.
- **Toggleable Challenges:** Algae blooms, root rot, clogged pumps, and power outages (flip the physical Wall Breaker switch or press `B`).
- **Pro Mode:** Hides optimal ranges from the HUD and pairs with the standalone `reference.html` Field Manual opened in a new tab.
- **Procedural Web Audio:** Cozy synthesized sound effects with mute toggle (`M`).

## Play Locally
Just double-click `index.html` to open it in any modern browser (Chrome, Edge, Firefox, Safari).

## Deploy to GitHub Pages (Step by Step)
1. Create a new public repository on GitHub (e.g. `grow-it-garden`).
2. Click **Add file → Upload files** and drag all 4 files (`index.html`, `style.css`, `game.js`, `reference.html`) into the repo.
3. Click **Commit changes**.
4. Go to **Settings → Pages**.
5. Under **Build and deployment → Source**, pick **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
6. Wait ~1 minute and refresh — your live game URL will appear at the top (`https://<username>.github.io/grow-it-garden/`).
