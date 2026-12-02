# Turbo Track

Turbo Track is a top-down arcade racer built with Phaser 3.90, JavaScript, Vite, HTML and CSS. Race Mara, Ivo and Sol for three laps on Green Circuit, Desert Dash and Neon Speedway. Finish in the top three to unlock the next circuit. Race times, best laps, and unlocks are stored in the current browser.

## Play and build

Use Node.js 22.12 or newer. Run `npm ci`, then `npm run dev` and open the Vite URL with the `/turbo-track/` path. Run `npm test` for simulation tests, `npm run build` for the production build and `npm run preview` to serve that build locally.

| Action | Input |
| --- | --- |
| Accelerate | W or Up |
| Brake and reverse | S or Down |
| Steer | A and D or Left and Right |
| Handbrake | Space |
| Pause or resume | Esc |
| Restart | R |
| Mute or unmute | M |

Follow the arrows and checkpoint markers. Cross each checkpoint in sequence and drive through the checkered strip in the forward direction. Drive over the cyan pads for a short speed boost. Brake early for tighter turns, particularly when boosted.

## Design and implementation

I chose racing as my third project to explore a different kind of timing. In Turbo Track, players balance speed against grip, study the next corner and find room to pass three other cars. Green Circuit teaches the controls on a wide course, Desert Dash adds narrower turns and barrels, and Neon Speedway places more boosts on a tighter layout.

The Kenney Racing Pack gives all three circuits consistent vehicle silhouettes, surfaces, barriers, and roadside props. CC0 allows redistribution of the original files with the game and lets me combine and recolor the art during rendering. Each shipped file and its purpose is listed in [asset credits](ASSET_CREDITS.md).

The installed skills used were `router`, `phaser-core`, `phaser-arcade-physics`, `input-systems`, `physics-tuning`, `game-ai`, `level-design`, `game-ui-ux`, `game-feel`, `audio-design`, `create-game-assets`, and `performance-optimization`. Phaser manages rendering, controls, cameras, particles, scenes and audio. The physics model runs independently so it can be tested without a browser.

The 120 Hz driving model tracks forward and lateral velocity. Throttle adds speed over time. Braking dissipates forward speed before reverse engages. Turning depends on speed, and the handbrake reduces lateral grip. Circular contacts separate cars and hazardous props. Track edges project the car back inside the legal road width and damp outward velocity.

AI drivers steer toward look-ahead points on the same track, slow for tight bends, and shift away from approaching hazards. They use the same vehicle and checkpoint rules as the player. Each vehicle advances through directional gates, and finish times are captured inside the crossing step. Position uses finish order for finishers and gate-validated course progress for cars still racing.

One challenge was keeping the illustrated road edges aligned with collision, AI and lap timing. The road ribbon, rails, checkpoint markers, minimap and AI path all use the same sampled centerline and road width. Fixed steps limit how far a fast car can travel between collision checks. Track artwork is composed once per circuit and reused across restarts.

## Testing

The five Node tests cover valid and invalid checkpoint sequences, backward crossings, braking and reverse, boost activation and expiry, car contact, and complete four-car races on all three circuits. The completion test feeds steering and throttle inputs through the same vehicle simulation used in the game.

Headless Microsoft Edge loaded the production build and all 29 PNG and OGG assets. The browser check used keyboard input for acceleration, steering, drift, brake, pause, mute and restart. A second browser run used scripted driving inputs to finish each circuit and verified results, unlocks and persistence after reload. Neither run reported a page or console error. A full human playthrough and an audio listening pass remain to be done.

## GitHub Pages

Create a new public repository named `turbo-track` and push this directory as its root to the `main` branch. In Settings → Pages, select GitHub Actions as the source, then run **Deploy Turbo Track** if the initial push ran before Pages was enabled. The workflow runs the tests, builds the game, and deploys `dist`. Vite uses the `/turbo-track/` base path.
