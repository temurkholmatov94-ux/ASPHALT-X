# ASPHALT-X

Original browser arcade driving game, with a real-time Three.js city and a lightweight
Canvas fallback if the 3D renderer cannot start.

**Play:** https://temurkholmatov94-ux.github.io/ASPHALT-X/

## Controls

| Action | Keyboard | Phone |
|---|---|---|
| Accelerate | Up / W | GAS |
| Brake / hold to reverse | Down / S | BRAKE |
| Steer | Left / Right or A / D | Left / Right |
| Drift | X / C with steering | DRIFT + steering |
| Nitro | Space / Shift with throttle | N₂O + GAS |
| Pause / resume | P | Pause / RESUME |

Select a car and tune it before starting. **Central Loop · AI Race** (default) pits you against three original opponents: Nova, Ghost and Blaze. Rookie, Standard and Expert set rival pace, cornering speed, acceleration and reward multipliers. Live standings use ordered checkpoints and sector progress; a race result locks when you cross the final gate. Awarded points persist locally when storage is available (otherwise only for the session). Rivals use distinct rounded racing lines, collision checks and braking for blockers, not the full player vehicle model or learned AI. Ambient traffic is disabled in this event. Points are earned in-game only and are not yet spendable. **Central Loop · Time Trial** is a timed two-lap street
circuit with a three-second countdown, seven ordered directional checkpoints per lap,
route guidance through intersections and a local per-car best time (when browser storage is available).
The highlighted gate and minimap show where to go next. Pausing stops the race clock.
Choose **City Distance Drive** for the original three distance stages instead.
In time trial and distance drive, ten autonomous ambient traffic vehicles travel rounded, right-hand lane routes, brake for traffic lights and nearby vehicles, and steer their front wheels through corners. They are not ranked race opponents. Lights use a shared simulation clock with amber and all-red clearance. Collisions accumulate directional body damage and reduce condition, acceleration, top speed and grip; restarting restores the car. Damage is an arcade abstraction, not soft-body physics. The city includes 16 blocks across five district types (downtown, residential, industrial, parks and plaza). A live map shows your position, heading and nearby traffic. Selecting Golden Hour, Neon Night or Sunlit City changes the sky and lighting, not the layout. Online rooms use the v2 world-position protocol;
they are a preview, not authoritative multiplayer racing.

## Architecture

- `physics.mjs`: 120 Hz fixed-step arcade bicycle steering, signed velocity,
  speed-sensitive steering, combined tyre-grip budget, delayed reverse, power taper,
  independent Ackermann front-wheel steering and per-tyre rolling distance;
  limited nitro, drift, oriented footprints, swept motion and spatial broadphase.
  A visual spring/damper models chassis pitch, roll and heave without lifting the
  wheel contact points. This is an arcade handling model, not a full tyre, gearbox
  or multi-body suspension simulation.
- `race.mjs`: ordered swept checkpoint crossing, countdown, lap and total timing, corner-aware guidance and local records.
- `competition.mjs`: fixed-step arcade opponents, ordered race ranking, difficulty and local reward accounting.
- `city.mjs`: varied original city districts, crosswalks, lane markings, landscaping, signal poles, signs and skyline; collision footprints are generated from solid visual geometry.
- `game3d.js`: 3D city, rigged cars, garage, UI, audio and touch input. Race cars use
  six original lofted body styles, individually modelled wheel arches, glass cabins, LED signatures, forged wheel designs and separate steering/rolling pivots. The garage defaults to the actual playable model; existing optional imported GLBs are selectable reference-only previews. City geometry is instanced, and static car meshes are batched by material. Sky, reflections and asphalt grain are generated locally.
- `game.js`: separate 2D fallback, disabled while the 3D renderer is active.
- `multiplayer.js`: optional Supabase room presence and world-position broadcasts.

## Run and test

Serve the repository via HTTP (ES modules require it):
```sh
python -m http.server 8000
```
Open http://localhost:8000. The live game serves the pinned Three.js 0.160.0 module directly from GitHub Pages, with CDN fallbacks. Run npm ci for local development.

With Node.js 20 or newer:
```sh
npm ci
npm run check
npm test
```
The physics tests cover acceleration, both steering directions, reverse, high-speed
collision, traffic and all four city boundaries, nitro and frame-rate invariance,
top speed, reverse delay, grip allocation, drift recovery, wheel paths,
suspension response and deterministic mixed-input stress testing. Traffic and damage tests cover signal phases, continuous route geometry, red-light stopping, two-minute deterministic traffic runs with a blocking player, all four impact zones and bounded dents. Design tests check six distinct geometries, steering envelopes, tuned collision bounds and exact city solid-footprint correspondence.
Race regressions verify gate direction, swept crossing, skipped-gate rejection, two-lap completion, route clearance, countdown and storage-denial behavior. Competitive regressions simulate all three difficulties to the finish without solid overlap, check yielding and ranking, and complete both player laps in the scene test without injecting vehicle state. The scene test verifies reward persistence and no repeated award.
The scene regression uses real Three.js objects and a counting renderer (not WebGL)
to exercise the actual game loop and mobile pointer event logic. Deployments run both
test suites before publishing static files.

Optional full-browser smoke test (Python Playwright installed, with Chromium available):

```sh
python tests/browser_smoke.py
# Or set CHROMIUM_PATH to a compatible browser executable.
```
It tests a mobile-sized WebGL session with simultaneous touch inputs, collisions,
reverse, damage and condition HUD, pause, actual first-checkpoint passage and the 2D fallback. The 2D compatibility mode remains a distance drive only. External network dependencies are isolated in
this test, so online rooms and remote GLBs require separate live checks.

For browser debugging: `window.ASPHALT_X_3D.diagnostics()` returns a read-only snapshot
including speed, position, front steering angles, wheel rotation, traffic state, vehicle condition, collision damage and
renderer statistics. Actual FPS depends on hardware and should be measured on-device.

## Scope and originality
ASPHALT-X is an independent project. Keep vehicle assets, music, branding and
environments original or appropriately licensed.

On phones, open **Game console / Diagnostics** beneath the race screen and tap **COPY REPORT**. Reports are copied locally and never transmitted automatically. A 15-second startup watchdog enables compatibility mode if the 3D renderer hangs.
