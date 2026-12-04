# Endgame: Ascension Coin Rebirth, Commander Slot HUD, Squad Synergy & Endless Tower — Design Spec

**Date:** 2026-12-04
**Status:** Proposed (Stage 2)
**Scope:** Long-term replayable endgame built around `STAGE_PEDESTAL_COUNT = 5` (no changes to existing 15 illustrated 5-pad backdrops).

## Intent & Why
Once players unlock World 12 (`singularity`) and clear `TOWER_MAX_FLOOR = 80`, progression plateaus. Simply awarding `+Cash` or `+Gems` on rebirth feels punishing, while adding a 6th physical pad is impossible without redrawing all 15 illustrated stage backdrops. A strict Fast-Rebirth granting **1 Ascension Coin per Rebirth**—keeping only endgame Chibis (`twin`, `omega`, `novel`, `anomaly`)—creates a genuine multi-run loop unlocking rule-breaking mechanics and QoL automation.

## Approaches Considered
1. **Classic Fast-Rebirth with 1 Ascension Coin + Keepsake Rarity Filter (Selected):**
   - Requires reaching World 12 (`singularity`).
   - Grants `1` Ascension Coin per Rebirth (`ascensionCount` + `ascensionCoins`).
   - **Kept across Rebirth:** Chibis of rarity `twin`, `omega`, `novel`, and `anomaly` (plus their Star tiers — automatically scaled down/up by `unlockedWorlds` via existing `getEffectiveChibiBaseDps` in `GameData.ts`; if the player owns none of those 4 tiers, `1x astral-recruit` is granted on plot slot `0` to prevent softlock), `Index` discovery records/milestones, `Achievements`, `towerMaxUnlockedFloor` (so Endless `81+` stays unlocked once Floor `80` is cleared), `Settings`, and all `Ascension` unlocks/coins.
   - **Reset on Rebirth:** `unlockedWorlds` (back to `underground`), `currentWorld`, `cash`, `gems`, `pickaxes`, `researchLevels`, `relics` (crafted & equipped), `chest`/`ores`, `plotUnits` levels/mutations/enchants, normal/weather/fusion/limited Chibis, and `bounties`.
2. **Non-Destructive Ascension Rank (Rejected):** Trade-off: avoids reset fear, but feels like a flat extra upgrade tab rather than a true idle rebirth cycle.

## Key Systems
1. **Ascension Coin Shop (`src/game/AscensionDomain.ts`, `src/ui/AscensionModalUi.ts`):**
   - Each major unlock costs `1` (or `1-2`) Ascension Coins so full completion spans multiple rebirths:
     - **Commander Slot HUD (`1 Coin`)**: Unlocks a 6th **HUD-only Leader/Patron slot** (badge + portrait card in top-right HUD; zero extra floor pads on 2D stage). The slotted Chibi contributes its passive team buff, World Resonance, and a flat `%` Team DPS / Crit aura.
     - **Overkill Splash (`1 Coin`)**: Excess ore damage in `OrePit2D` arcs (`75%–85%`) to an adjacent alive ore node.
     - **Relic Slot #4 (`1 Coin`)**: Expands `MAX_EQUIPPED_RELICS` (`3 -> 4`) in Forge.
     - **Fever Floor Lv.1 (`1 Coin`)**: Overclock Fever never decays below Tier 1 while active in Mine.
     - **Auto-Upgrade Plot (`1 Coin`)**: Unlocks an optional toggle to auto-spend excess Cash on Plot Stats/Levels during fast runs.
     - **Enchant Lock / Dual Pit Event (`2 Coins` / `1 Coin`)**: Protect preferred enchant/mutation roll or allow `golden_vein` + `crystal_surge` overlap.
2. **Squad Synergy (`src/game/PlotUnitsDomain.ts`, `src/ui/WeatherDpsHudUi.ts`):**
   - Adds tier/composition synergy bonuses across the 5 pedestal slots (e.g., *Omega Vanguard*, *Prismatic Trio*, *Singularity Apex*) displayed as a clickable HUD Synergy pill alongside `T1–T3` Team Presets.
3. **Endless Tower `81+` (`src/game/TowerData.ts`, `src/game/TowerRunDomain.ts`, `src/ui/TowerUi.ts`):**
   - Unlocks Floor `81+` indefinitely after Floor `80` clear with exponential HP scaling, rotating Endless Anomalies, and milestone rewards (Gems, Dice, Tower Coins).

## Constraints & Verification
- Backward-compatible save migration in `GameStateSave.ts` (default `ascensionCount: 0`, `ascensionCoins: 0`, empty unlocks/commander for existing saves).
- `STAGE_PEDESTAL_COUNT` remains `5` everywhere.
- Full Vitest coverage + `npm.cmd run build`.
