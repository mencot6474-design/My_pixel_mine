import type { SceneMode } from './StageContract';

export const FOCUS_TARGET_DURATION_SEC = 6;
export const FOCUS_TARGET_COOLDOWN_SEC = 12;
export const FOCUS_MINE_DMG_MULT = 1.85;
export const FOCUS_BOSS_DMG_MULT = 1.45;
export const FOCUS_PIT_EVENT_PAYOUT_BONUS = 0.25;

export const BURST_SYNC_DURATION_SEC = 4;
export const BURST_SYNC_COOLDOWN_SEC = 18;
export const BURST_SYNC_CRIT_CHANCE_BONUS = 0.25;
export const BURST_SYNC_CRIT_DMG_BONUS = 1.2;
export const BURST_SYNC_FEVER_CHARGE = 30;
export const BURST_SYNC_ARENA_DMG_MULT = 1.2;

export type TacticalCommandId = 'focus_target' | 'burst_sync';

export interface TacticalCommandState {
  focusActiveUntil: number;
  focusCooldownUntil: number;
  focusedNodeId: number | null;
  burstActiveUntil: number;
  burstCooldownUntil: number;
}

export interface TacticalSingleSnapshot {
  active: boolean;
  ready: boolean;
  remainingSec: number;
  cooldownSec: number;
  durationSec: number;
  totalCooldownSec: number;
}

export interface TacticalCommandSnapshot {
  focus: TacticalSingleSnapshot;
  burst: TacticalSingleSnapshot;
  focusedNodeId: number | null;
}

export interface TacticalCombatModifiers {
  focusActive: boolean;
  burstActive: boolean;
  focusedNodeId: number | null;
  dmgMult: number;
  critChanceBonus: number;
  critDmgBonus: number;
  pitEventPayoutMult: number;
}

export function createInitialTacticalCommandState(): TacticalCommandState {
  return {
    focusActiveUntil: 0,
    focusCooldownUntil: 0,
    focusedNodeId: null,
    burstActiveUntil: 0,
    burstCooldownUntil: 0,
  };
}

/** Activates Focus Target when off cooldown and locks the preferred priority ore node. */
export function triggerFocusTargetDomain(
  tc: TacticalCommandState,
  preferredNodeId: number | null = null,
  nowMs: number = Date.now()
): boolean {
  if (nowMs < tc.focusCooldownUntil) return false;
  tc.focusActiveUntil = nowMs + FOCUS_TARGET_DURATION_SEC * 1000;
  tc.focusCooldownUntil = nowMs + FOCUS_TARGET_COOLDOWN_SEC * 1000;
  if (preferredNodeId !== null && Number.isInteger(preferredNodeId) && preferredNodeId >= 0) {
    tc.focusedNodeId = preferredNodeId;
  }
  return true;
}

/** Activates Burst Sync when off cooldown. */
export function triggerBurstSyncDomain(
  tc: TacticalCommandState,
  nowMs: number = Date.now()
): boolean {
  if (nowMs < tc.burstCooldownUntil) return false;
  tc.burstActiveUntil = nowMs + BURST_SYNC_DURATION_SEC * 1000;
  tc.burstCooldownUntil = nowMs + BURST_SYNC_COOLDOWN_SEC * 1000;
  return true;
}

/** Updates the player's selected priority Pit node without altering cooldowns. */
export function setFocusedNodeDomain(
  tc: TacticalCommandState,
  nodeId: number | null
): void {
  tc.focusedNodeId =
    nodeId !== null && Number.isInteger(nodeId) && nodeId >= 0 ? nodeId : null;
}

export function getTacticalCommandSnapshotDomain(
  tc: TacticalCommandState,
  nowMs: number = Date.now()
): TacticalCommandSnapshot {
  const focusRem = Math.max(0, (tc.focusActiveUntil - nowMs) / 1000);
  const focusCd = Math.max(0, (tc.focusCooldownUntil - nowMs) / 1000);
  const burstRem = Math.max(0, (tc.burstActiveUntil - nowMs) / 1000);
  const burstCd = Math.max(0, (tc.burstCooldownUntil - nowMs) / 1000);
  return {
    focus: {
      active: focusRem > 0,
      ready: focusCd <= 0,
      remainingSec: focusRem,
      cooldownSec: focusCd,
      durationSec: FOCUS_TARGET_DURATION_SEC,
      totalCooldownSec: FOCUS_TARGET_COOLDOWN_SEC,
    },
    burst: {
      active: burstRem > 0,
      ready: burstCd <= 0,
      remainingSec: burstRem,
      cooldownSec: burstCd,
      durationSec: BURST_SYNC_DURATION_SEC,
      totalCooldownSec: BURST_SYNC_COOLDOWN_SEC,
    },
    focusedNodeId: tc.focusedNodeId,
  };
}

/** Computes active damage, crit, and Pit Event payout modifiers for the given combat mode. */
export function getTacticalCombatModifiers(
  tc: TacticalCommandState,
  mode: SceneMode,
  nowMs: number = Date.now()
): TacticalCombatModifiers {
  const focusActive = nowMs < tc.focusActiveUntil;
  const burstActive = nowMs < tc.burstActiveUntil;
  const focusMult = !focusActive
    ? 1
    : mode === 'mine'
      ? FOCUS_MINE_DMG_MULT
      : FOCUS_BOSS_DMG_MULT;
  const burstMult = burstActive && mode !== 'mine' ? BURST_SYNC_ARENA_DMG_MULT : 1;
  return {
    focusActive,
    burstActive,
    focusedNodeId: tc.focusedNodeId,
    dmgMult: focusMult * burstMult,
    critChanceBonus: burstActive ? BURST_SYNC_CRIT_CHANCE_BONUS : 0,
    critDmgBonus: burstActive ? BURST_SYNC_CRIT_DMG_BONUS : 0,
    pitEventPayoutMult: focusActive ? 1 + FOCUS_PIT_EVENT_PAYOUT_BONUS : 1,
  };
}
