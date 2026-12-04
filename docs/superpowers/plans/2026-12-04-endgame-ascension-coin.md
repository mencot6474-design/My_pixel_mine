# Endgame: Ascension Coin Rebirth, Commander Slot HUD, Squad Synergy & Endless Tower Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native inline execution per `native-model-only.md`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the 4 endgame pillars: 1-Coin-per-Rebirth Fast-Rebirth (`AscensionDomain`, keeping only `twin`/`omega`/`novel`/`anomaly` Chibis + Index/Achievements/Endless unlock), HUD-only Commander Slot, cross-tier Squad Synergy, and Endless Tower `81+`.

**Architecture:** `AscensionDomain` manages Ascension Coin upgrades (`commander_slot`, `overkill_splash`, `relic_slot_4`, `fever_floor`, `auto_upgrade_plot`, `dual_pit_event`, `enchant_lock`), Rebirth keep/reset rules, and Commander Aura bonuses; `SquadSynergyDomain` evaluates active 5-pad + Commander composition; `TowerData` / `TowerRunDomain` add opt-in Endless Mode (`81+`) without breaking Floor `1-80` victory invariants.

**Tech Stack:** TypeScript, PixiJS v8, Tailwind CSS v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-endgame-ascension-coin-design.md`

## Global Constraints
- `STAGE_PEDESTAL_COUNT` remains `5`; Commander Slot renders strictly in HUD/UI with zero extra stage floor pads.
- Requires World 12 (`singularity`) unlocked to Rebirth; grants `1` Ascension Coin per Rebirth.
- Keepsake filter on Rebirth: keep only `twin`, `omega`, `novel`, `anomaly` Chibis (+ Stars), `Index`, `Achievements`, `towerBestFloor`/`towerBestEndlessFloor`, and `Ascension` tree/coins; if zero kept Chibis owned, grant `1x astral-recruit` on slot `0`.
- Preserve existing `Tower` Floor `1-80` campaign behavior (`getTowerFloorDef(99).floor === 80` when `allowEndless` is false).

## Review Focus
- Deserializing a save with `relic_slot_4` unlocked and 4 equipped relics must not truncate the 4th relic in `GameStateSave.ts`.
- Rebirth when player owns zero `twin`/`omega`/`novel`/`anomaly` Chibis must grant `1x astral-recruit` on slot `0` and clear invalid `commanderChibiId`.
- `Overkill Splash` in `OrePit2D` must chain excess damage once per break without infinite recursion when multiple ores die simultaneously.
- `Fever Floor Lv.1` must keep Overclock active at Tier 1 minimum without locking promotion to Tier 2 / Tier 3.
- Endless Tower (`81+`) must never affect Floor `1-80` victory tests or `towerBestFloor` clamping (`<= 80`).

---

### Task 1: `AscensionDomain`, `SquadSynergyDomain`, Rebirth & Save Migration

**Files:**
- Create: `src/game/AscensionDomain.ts`, `src/game/SquadSynergyDomain.ts`
- Modify: `src/game/GameStateSave.ts`, `src/game/GameState.ts`, `src/game/PlotUnitsDomain.ts`, `src/game/ResearchRelicsDomain.ts`, `src/game/OverclockDomain.ts`
- Test: `tests/state-modules.test.ts`

- [ ] **Step 1: Write failing tests for Ascension Rebirth keep/reset, 1 Coin/Rebirth, Commander Aura, Squad Synergy, Relic Slot #4, & Save round-trip**
- [ ] **Step 2: Run `npm.cmd test -- tests/state-modules.test.ts` and confirm fail**
- [ ] **Step 3: Implement `AscensionDomain.ts`, `SquadSynergyDomain.ts`, and wire into `GameStateSave.ts`, `GameState.ts`, `PlotUnitsDomain.ts`, `ResearchRelicsDomain.ts`, `OverclockDomain.ts`**
- [ ] **Step 4: Run `npm.cmd test -- tests/state-modules.test.ts` and confirm pass**

---

### Task 2: Endless Tower `81+` & `Overkill Splash` / `Dual Pit Event` in `OrePit2D` / `MineStage2D`

**Files:**
- Modify: `src/game/TowerData.ts`, `src/game/TowerRunDomain.ts`, `src/game/StageContract.ts`, `src/game2d/OrePit2D.ts`, `src/game2d/MineStage2D.ts`, `src/main.ts`
- Test: `tests/state-modules.test.ts`, `tests/stage-2d.test.ts`

- [ ] **Step 1: Write failing tests for Endless Tower `81+` (`startTowerEndlessRunDomain`, `getTowerFloorDef(85, true)`) and `OrePit2D` Overkill Splash + Dual Pit Event**
- [ ] **Step 2: Run tests to confirm fail**
- [ ] **Step 3: Implement Endless Tower `81+` in `TowerData.ts`/`TowerRunDomain.ts`, and `Overkill Splash` + `Dual Pit Event` in `OrePit2D.ts`/`MineStage2D.ts`/`main.ts`**
- [ ] **Step 4: Run `npm.cmd test -- tests/state-modules.test.ts tests/stage-2d.test.ts` and confirm pass**

---

### Task 3: Endgame HUD & Modals (`AscensionModalUi`, Commander Slot HUD, Synergy Pill, `ForgeModalUi` Slot 4, `TowerUi` Endless)

**Files:**
- Create: `src/ui/AscensionModalUi.ts`
- Modify: `src/ui/HudShared.ts`, `src/ui/HudChromeRenderer.ts`, `src/ui/WeatherDpsHudUi.ts`, `src/ui/ForgeModalUi.ts`, `src/ui/TowerUi.ts`, `src/ui/HudActionRouter.ts`, `src/ui/HudWiring.ts`, `src/ui/GameHud.ts`
- Test: `tests/hud-modules.test.ts`

- [ ] **Step 1: Write failing HUD tests for `AscensionModalUi`, Commander Slot HUD badge, Synergy Pill, Forge 4th Relic Slot, and Endless Tower UI**
- [ ] **Step 2: Run `npm.cmd test -- tests/hud-modules.test.ts` and confirm fail**
- [ ] **Step 3: Implement `AscensionModalUi.ts` and wire Commander Slot HUD, Synergy Pill, Relic Slot 4, Endless Tower 81+, and Auto-Upgrade toggle**
- [ ] **Step 4: Run full `npm.cmd test`, `npm.cmd run build`, and update `GAME_MAP.md`**
