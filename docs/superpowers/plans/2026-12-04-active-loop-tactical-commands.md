# Active Loop: Tactical Commands & Interactive Pit Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native inline execution per `native-model-only.md`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two cooldown-gated Tactical Commands (`Focus Target` and `Burst Sync`) plus clickable priority targeting for Pit Events (`golden_vein` / `crystal_surge`) across `Mine`, `Tower`, `Omega`, and `Rift`.

**Architecture:** A pure in-memory `TacticalCommandDomain` owns cooldowns, active windows, and focused node state; `GameState` exposes command triggers and multipliers to `MineStage2D` / `OrePit2D` and the Tower/Omega/Rift strike bridges; `TacticalCommandHudUi` renders two compact Sticker-Pop command pills updated on the `100ms` HUD tick.

**Tech Stack:** TypeScript, PixiJS v8, Tailwind CSS v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-active-loop-tactical-commands-design.md`

## Global Constraints
- Strict TypeScript (no `any`), pure domain testable in headless Vitest without DOM/WebGL.
- No spam-clicking damage; clicking an ore only sets priority focus target.
- No new 2D stage backdrops or extra floor pads (`STAGE_PEDESTAL_COUNT` remains `5`).
- Keyboard hotkeys `Q` (`Focus Target`) and `E` (`Burst Sync`) must not conflict with `1-9` hotbar keys and must respect tutorial/modal guards.
- Verify with `npm.cmd test` and `npm.cmd run build`.

## Review Focus
- Clicking a dead or respawning ore in `OrePit2D` must not lock focus onto an invisible slot; fallback must resolve Meteor > alive Pit Event ore > highest-HP alive ore.
- `Focus Target` + `Burst Sync` active state must cleanly pause/avoid breaking `30s` Boss / Tower timers during transitions (`adPaused` / `setTransitionPaused`).
- Breaking a Pit Event ore while `Focus Target` is active must grant `+25%` bonus payout exactly once without breaking `onOreBroken` meteor/variant paths.
- Cooldowns must remain accurate against monotonic `nowMs` (`triggerFocusTarget` rejects calls while on cooldown; `sync` clamps negatives).
- Arena strike bridges (`Tower`, `Omega`, `Rift`) must apply `Focus Target` and `Burst Sync` multipliers cleanly and display the command buttons across all 4 combat modes without overlapping existing HUD rails.

---

### Task 1: Pure `TacticalCommandDomain` & `GameState` / Combat Integration

**Files:**
- Create: `src/game/TacticalCommandDomain.ts`
- Modify: `src/game/GameState.ts`, `src/main.ts`
- Test: `tests/state-modules.test.ts`

**Interfaces:**
- Produces:
  - `TacticalCommandId = 'focus_target' | 'burst_sync'`
  - `TacticalCommandState`, `TacticalCommandSnapshot`
  - `createInitialTacticalCommandState()`, `triggerFocusTargetDomain(tc, nowMs)`, `triggerBurstSyncDomain(tc, nowMs)`, `getTacticalCommandSnapshotDomain(tc, nowMs)`, `getTacticalCombatModifiers(tc, mode, nowMs)`
  - `GameState.triggerFocusTarget(preferredNodeId?)`, `GameState.triggerBurstSync()`, `GameState.setFocusedOreNodeId(nodeId)`, `GameState.getTacticalCommandSnapshot()`

- [ ] **Step 1: Write failing domain tests in `tests/state-modules.test.ts`** (cooldown gating, active multipliers, focus target selection, pit event +25% bonus)
- [ ] **Step 2: Run `npx vitest run tests/state-modules.test.ts` and confirm fail**
- [ ] **Step 3: Implement `src/game/TacticalCommandDomain.ts` and wire into `GameState.ts` + `main.ts`**
- [ ] **Step 4: Run `npx vitest run tests/state-modules.test.ts` and confirm pass**

---

### Task 2: Clickable Pit Targeting, Reticle & VFX in `OrePit2D`, `MineStage2D`, & Arenas

**Files:**
- Modify: `src/game/StageContract.ts`, `src/game2d/OrePit2D.ts`, `src/game2d/MineStage2D.ts`, `src/game2d/TowerArena2D.ts`, `src/game2d/BossArena2D.ts`
- Test: `tests/stage-2d.test.ts`

**Interfaces:**
- Consumes: `TacticalCommandDomain` modifiers (`focusActive`, `burstActive`, `focusMineDmgMult`)
- Produces:
  - `MineSceneCallbacks.onOreNodeClick?: (nodeId: number, pitEventKind?: PitEventKind) => void`
  - `IMineStage.setTacticalState(opts: { focusActive: boolean; burstActive: boolean; focusedNodeId: number | null; focusMineDmgMult: number; burstCritChanceBonus: number; burstCritDmgBonus: number })`
  - Pure helper `resolvePriorityOreNodeId(nodes, meteorAlive, preferredNodeId)` in `src/game/PitDomain.ts`

- [ ] **Step 1: Write failing pure targeting helper & 2D stage contract tests in `tests/stage-2d.test.ts`**
- [ ] **Step 2: Run `npx vitest run tests/stage-2d.test.ts` and confirm fail**
- [ ] **Step 3: Implement `resolvePriorityOreNodeId` in `PitDomain.ts`, clickable nodes + reticle in `OrePit2D.ts`, tactical combat modifiers + stage sync in `MineStage2D.ts` / `TowerArena2D.ts` / `BossArena2D.ts`, and wire in `main.ts`**
- [ ] **Step 4: Run `npx vitest run tests/stage-2d.test.ts` and confirm pass**

---

### Task 3: Tactical Command HUD UI (`Mine`, `Tower`, `Omega`, `Rift`) & Hotkeys (`Q`, `E`)

**Files:**
- Create: `src/ui/TacticalCommandHudUi.ts`
- Modify: `src/ui/HudChromeRenderer.ts`, `src/ui/HudActionRouter.ts`, `src/ui/HudWiring.ts`, `src/ui/GameHud.ts`, `src/ui/TowerArenaHudUi.ts`, `src/ui/OmegaArenaHudUi.ts`, `src/ui/RiftArenaHudUi.ts`
- Test: `tests/hud-modules.test.ts`

**Interfaces:**
- Consumes: `GameState.triggerFocusTarget()`, `GameState.triggerBurstSync()`, `GameState.getTacticalCommandSnapshot()`
- Produces: `renderTacticalCommandBarHtml(snapshot, sceneMode)`, `updateTacticalCommandBarDom(root, snapshot)`

- [ ] **Step 1: Write failing HUD tests in `tests/hud-modules.test.ts`** (renders Q/E buttons, live cooldown updates, hides in shop/altar/fusion)
- [ ] **Step 2: Run `npx vitest run tests/hud-modules.test.ts` and confirm fail**
- [ ] **Step 3: Implement `TacticalCommandHudUi.ts` and wire into `HudChromeRenderer.ts`, arena HUDs, `HudActionRouter.ts`, `HudWiring.ts`, and `GameHud.ts`**
- [ ] **Step 4: Run `npm.cmd test` and `npm.cmd run build` and confirm green; update `GAME_MAP.md`**
