# ASPHALT-X Development Roadmap

## Phase 0 — Project foundation
- [x] Create public GitHub repository
- [x] Define initial game vision
- [x] Select Unreal Engine 5 as the planned engine
- [ ] Create the Unreal project locally
- [ ] Add project files and build instructions
- [ ] Establish Git LFS for large binary assets

## Phase 1 — Driving prototype
- [ ] Configure vehicle physics and input
- [ ] Implement acceleration, braking, steering, and reverse
- [ ] Tune arcade grip and drift behavior
- [ ] Add nitro boost
- [ ] Add chase camera and speed feedback
- [ ] Test with keyboard and gamepad

## Phase 2 — First race
- [ ] Build one original circuit greybox
- [ ] Add checkpoints and lap tracking
- [ ] Add countdown, race state, finish, and restart
- [ ] Add speed, nitro, lap, and position HUD
- [ ] Add basic opponent AI

## Phase 3 — Presentation
- [ ] Replace greybox with original environment art
- [ ] Add lighting, VFX, materials, and post-processing
- [ ] Add original/licensed engine, tire, collision, and UI audio
- [ ] Add menus and car selection

## Phase 4 — Progression and release preparation
- [ ] Add events, rewards, and car upgrades
- [ ] Profile performance and optimize
- [ ] Add settings and accessibility options
- [ ] Prepare test builds and QA checklist

## Later milestones
- Online multiplayer
- Additional cars and tracks
- Mobile platform support
- Cloud saves and leaderboards

**Milestone rule:** each phase should produce a tested, playable build before the next phase expands scope.

## Browser prototype — driving stability
- [x] Fixed-step driving model, continuous turns, front steering and wheel roll
- [x] Solid world geometry, vehicle footprints, swept collision, impact feedback
- [x] Reverse, bounded nitro, pause, restart and independent touch inputs
- [x] Instanced city scenery and limited effects; hidden fallback no longer simulates
- [x] Automated physics and scene-level regressions, required before deployment
- [ ] Profile GPU/FPS on physical Android devices
- [ ] Verify separate axle/wheel rigging for imported vehicle assets in race mode
- [x] Two-lap checkpoint-based Central Loop, start countdown, route guidance, elapsed clock and local personal records
- [x] Three ranked arcade opponents, three difficulty levels, live standings, race results and persistent race points
- [ ] Additional timed circuits, spendable reward progression and authoritative online racing
