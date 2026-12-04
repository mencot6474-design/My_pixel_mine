# Active Loop: Tactical Commands & Interactive Pit Events — Design Spec

**Date:** 2026-12-04
**Status:** Proposed (Stage 1)
**Scope:** Active player agency on top of the uniform `0.5s` auto-battle loop (`Mine`, `Tower`, `Omega`, `Rift`) without re-introducing tap spam.

## Intent & Why
Since manual tap-tap, Chibi Ultimates, and Hyper Encore were removed in favor of `0.5s` staggered auto-battle, active players watching `Mine`, `Tower`, `Omega`, or `Rift` have limited tactical impact during `30s` boss timers or Pit Events (`golden_vein`, `crystal_surge`). Two cooldown-gated Tactical Commands plus clickable priority targeting in the 5-ore Pit restore crisp active decision-making.

## Goals & Non-Goals
- **Goals:**
  - Pure domain `src/game/TacticalCommandDomain.ts` tracking cooldowns and active durations for `focus_target` and `burst_sync` in memory (session-level, no save bloat).
  - **Command 1 — `Focus Target`** (`duration: 6s`, `cooldown: 12s`):
    - Forces all 5 Chibis in `Mine` (via `MineStage2D` / `OrePit2D`) and `Tower` waves to concentrate their `0.5s` strikes on a single priority ore node (`+85%` focused damage), and focuses Boss weakpoint (`+45%` Boss damage) in `Omega` / `Rift`.
    - In `Mine`, auto-selects an alive Weather Meteor, Pit Event ore (`golden_vein` / `crystal_surge`), or highest-HP ore; clicking any alive ore in `OrePit2D` retargets `Focus Target` (or sets preferred priority target even before activation) with a crisp target reticle overlay.
  - **Command 2 — `Burst Sync`** (`duration: 4s`, `cooldown: 18s`):
    - Accelerates squad cadence / strike punch (`+120%` Chibi Crit DMG and `+25%` Crit Chance during window) and grants instant `+30%` Overclock Fever charge in `Mine` (or `+20%` team damage surge in `Tower`/`Omega`/`Rift`).
    - Triggers synchronized gold/prismatic laser accents in `SkillVfx2D` without breaking `0.5s` base stagger invariants.
  - **Interactive Pit Events (`PitEventsDomain.ts`, `OrePit2D.ts`)**:
    - Clicking an active `golden_vein` or `crystal_surge` ore node highlights/selects it as priority target and triggers a clear visual reticle + feedback pulse; breaking a Pit Event ore while `Focus Target` is active grants a `+25%` bonus to its event payout (`oreDropMult` / `bonusGems`).
  - **HUD Integration (`HudChromeRenderer.ts`, `GameHud.ts`, `WorldOverlayHudUi.ts`)**:
    - Two compact Sticker-Pop command buttons anchored cleanly above the Hotbar in `mine` (and alongside arena action bar in `tower`/`omega`/`rift`), updating live on the `100ms` HUD tick without full-HUD re-renders, plus keyboard shortcuts (`Q` / `E` or `F` / `G` avoiding `1-9` hotbar keys).
- **Non-Goals:**
  - No spam-clicking damage; clicking an ore only selects the focus target.
  - No new 2D stage backdrops or extra floor pads.

## Constraints & Verification
- Strict TypeScript, pure domain unit tests in `tests/state-modules.test.ts` and `tests/hud-modules.test.ts` / `tests/stage-2d.test.ts`.
- Verify with `npm.cmd test`, `npm.cmd run build`, and browser smoke test (`npm.cmd run dev`).
