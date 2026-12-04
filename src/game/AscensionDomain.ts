import { getActiveAnomalyPassiveBonuses } from './AnomalyData';
import { type ChibiRarity, getChibiById } from './ChibiCatalog';
import {
  CHIBI_STAR_TIERS,
  computeWorldResonances,
  type WorldId,
} from './GameData';
import { createEmptyResearchLevels, type PlotUnitState, type ResearchLevelsMap } from './GameStateSave';
import { getActiveOmegaPassiveBonuses } from './OmegaData';
import { getActivePremiumPassiveBonuses } from './PremiumShopData';
import { getActiveFusionPassiveBonuses } from './FusionDomain';
import type { TeamPresetSlots } from './TeamPresetsDomain';
import { STAGE_PEDESTAL_COUNT } from './WorldPalettes';

export const ASCENSION_REQUIRED_WORLD_ID: WorldId = 'singularity';
export const ASCENSION_COINS_PER_REBIRTH = 1;
export const ASCENSION_DMG_PER_REBIRTH_PCT = 0.5;
export const ASCENSION_SPLASH_DMG_RATIO = 0.8;

export const ASCENSION_KEPT_RARITIES: ReadonlySet<ChibiRarity> = new Set<ChibiRarity>([
  'twin',
  'omega',
  'novel',
  'anomaly',
]);

export type AscensionUpgradeId =
  | 'commander_slot'
  | 'overkill_splash'
  | 'relic_slot_4'
  | 'fever_floor'
  | 'auto_upgrade_plot'
  | 'dual_pit_event'
  | 'enchant_lock';

export interface AscensionUpgradeDef {
  id: AscensionUpgradeId;
  name: string;
  costCoins: number;
  tag: string;
  desc: string;
  color: string;
}

export const ASCENSION_UPGRADES: readonly AscensionUpgradeDef[] = [
  {
    id: 'commander_slot',
    name: 'Commander Slot (HUD)',
    costCoins: 1,
    tag: 'LEADER',
    desc: 'Unlock a 6th HUD-only Commander slot sharing its passive aura, World Resonance, +25% Team DPS & +10% Crit.',
    color: '#fbbf24',
  },
  {
    id: 'overkill_splash',
    name: 'Overkill Splash',
    costCoins: 1,
    tag: 'COMBAT',
    desc: '80% excess damage when an ore breaks arcs straight into an adjacent alive Pit ore.',
    color: '#22d3ee',
  },
  {
    id: 'relic_slot_4',
    name: 'Relic Slot #4',
    costCoins: 1,
    tag: 'FORGE',
    desc: 'Expand Forge equipped Relic capacity from 3 to 4 simultaneous Relics.',
    color: '#a855f7',
  },
  {
    id: 'fever_floor',
    name: 'Fever Floor Lv.1',
    costCoins: 1,
    tag: 'FEVER',
    desc: 'Overclock Fever stays permanently active at Lv.1 minimum while mining.',
    color: '#f97316',
  },
  {
    id: 'auto_upgrade_plot',
    name: 'Auto-Upgrade Plots',
    costCoins: 1,
    tag: 'QOL',
    desc: 'Unlock an Auto-Upgrade toggle that spends excess Cash on Plot levels automatically.',
    color: '#4ade80',
  },
  {
    id: 'dual_pit_event',
    name: 'Dual Pit Event',
    costCoins: 1,
    tag: 'EVENT',
    desc: 'Allow Golden Vein and Crystal Surge to spawn simultaneously on 2 Pit nodes.',
    color: '#fde047',
  },
  {
    id: 'enchant_lock',
    name: 'Enchant Protection',
    costCoins: 2,
    tag: 'ALTAR',
    desc: '2× Mythic/Exotic Enchant roll odds at the Altar and guard higher-tier rolls.',
    color: '#f472b6',
  },
];

export function getAscensionUpgradeById(id: string): AscensionUpgradeDef | undefined {
  return ASCENSION_UPGRADES.find((u) => u.id === id);
}

/** Returns true if a Chibi belongs to the 4 kept tiers (twin, omega, novel, anomaly). */
export function isAscensionKeptChibi(chibiId: string): boolean {
  const def = getChibiById(chibiId);
  return Boolean(def && ASCENSION_KEPT_RARITIES.has(def.rarity));
}

export interface CommanderAuraBonuses {
  chibiId: string | null;
  teamDmgPct: number;
  critChanceBonus: number;
  oreDropPct: number;
  oreSellPct: number;
  feverChargePct: number;
}

/** Computes HUD Commander Slot passive team buffs without adding a 6th arena floor pad. */
export function getCommanderAuraBonuses(
  commanderChibiId: string | null,
  starsOrMap: number | Record<string, number>,
  unlocked: boolean
): CommanderAuraBonuses {
  if (!unlocked || !commanderChibiId) {
    return {
      chibiId: null,
      teamDmgPct: 0,
      critChanceBonus: 0,
      oreDropPct: 0,
      oreSellPct: 0,
      feverChargePct: 0,
    };
  }
  const def = getChibiById(commanderChibiId);
  if (!def) {
    return {
      chibiId: null,
      teamDmgPct: 0,
      critChanceBonus: 0,
      oreDropPct: 0,
      oreSellPct: 0,
      feverChargePct: 0,
    };
  }
  const stars =
    typeof starsOrMap === 'number'
      ? Math.max(1, Math.min(CHIBI_STAR_TIERS.length, Math.floor(starsOrMap)))
      : Math.max(1, Math.min(CHIBI_STAR_TIERS.length, Math.floor(starsOrMap[commanderChibiId] ?? 1)));
  const starScale = 1 + (stars - 1) * 0.2;

  let teamDmgPct = 0.25 * starScale;
  const critChanceBonus = 0.1;
  let oreDropPct = 0.15 * starScale;
  let oreSellPct = 0;
  let feverChargePct = 0.15;

  const starRecord = { [commanderChibiId]: stars };
  const prem = getActivePremiumPassiveBonuses([commanderChibiId], starRecord);
  const omega = getActiveOmegaPassiveBonuses([commanderChibiId], starRecord);
  const anom = getActiveAnomalyPassiveBonuses([commanderChibiId], starRecord);
  const fusion = getActiveFusionPassiveBonuses([commanderChibiId], starRecord);

  teamDmgPct += prem.teamDmgPct + omega.teamDmgPct + anom.teamDmgPct + fusion.teamDmgPct;
  oreDropPct += prem.oreDropPct + omega.oreDropPct + anom.oreDropPct + fusion.oreDropPct;
  oreSellPct += prem.oreSellPct + omega.oreSellPct + anom.oreSellPct + fusion.oreSellPct;

  return {
    chibiId: commanderChibiId,
    teamDmgPct,
    critChanceBonus,
    oreDropPct,
    oreSellPct,
    feverChargePct,
  };
}

/** Counts World Resonances across the 5 pedestals plus an unlocked HUD Commander. */
export function computeSquadWorldResonances(
  plotMiners: readonly (string | null)[],
  commanderChibiId: string | null,
  commanderUnlocked: boolean
) {
  const combined =
    commanderUnlocked && commanderChibiId ? [...plotMiners, commanderChibiId] : [...plotMiners];
  return computeWorldResonances(combined);
}

export interface AscensionDomainContext {
  ascensionCount: number;
  ascensionCoins: number;
  ascensionUnlocks: Set<AscensionUpgradeId>;
  commanderChibiId: string | null;
  autoUpgradePlots: boolean;
  unlockedWorlds: WorldId[];
  activeWorldId: WorldId;
  cash: number;
  gems: number;
  researchLevels: ResearchLevelsMap;
  miners: Record<string, number>;
  chestMiners: Record<string, number>;
  ores: Record<string, number>;
  chestOres: Record<string, number>;
  others: Record<string, number>;
  hotbar: (string | null)[];
  plotMiners: (string | null)[];
  plotUnits: (PlotUnitState | null)[];
  stashedUnits: Record<string, PlotUnitState[]>;
  chibiStars: Record<string, number>;
  ownedPickaxes: Record<string, number>;
  ownedEnchants: Record<string, number>;
  enchantDice: number;
  craftedRelics: Set<string>;
  equippedRelics: string[];
  activeBoosts: Record<string, number>;
  bounties: unknown[];
  teamPresets: TeamPresetSlots[];
  selectedHotbarSlot: number;
  createPlotUnit: (chibiId: string) => PlotUnitState;
}

export function canPerformAscensionDomain(
  ctx: Pick<AscensionDomainContext, 'unlockedWorlds'>
): boolean {
  return ctx.unlockedWorlds.includes(ASCENSION_REQUIRED_WORLD_ID);
}

export function buyAscensionUpgradeDomain(
  ctx: Pick<AscensionDomainContext, 'ascensionCoins' | 'ascensionUnlocks'>,
  upgradeId: AscensionUpgradeId,
  emit: () => void = () => {}
): boolean {
  const def = getAscensionUpgradeById(upgradeId);
  if (!def || ctx.ascensionUnlocks.has(upgradeId)) return false;
  if (ctx.ascensionCoins < def.costCoins) return false;
  ctx.ascensionCoins -= def.costCoins;
  ctx.ascensionUnlocks.add(upgradeId);
  emit();
  return true;
}

/** Equips or clears a spare owned Chibi in the HUD Commander Slot. */
export function setCommanderChibiDomain(
  ctx: Pick<AscensionDomainContext, 'ascensionUnlocks' | 'commanderChibiId' | 'miners' | 'plotMiners'>,
  chibiId: string | null,
  emit: () => void = () => {}
): boolean {
  if (!ctx.ascensionUnlocks.has('commander_slot')) return false;
  if (chibiId === null) {
    ctx.commanderChibiId = null;
    emit();
    return true;
  }
  const owned = ctx.miners[chibiId] || 0;
  const placed = ctx.plotMiners.filter((id) => id === chibiId).length;
  if (owned <= 0 || owned <= placed || !getChibiById(chibiId)) return false;
  ctx.commanderChibiId = chibiId;
  emit();
  return true;
}

/**
 * Performs Fast-Rebirth Ascension:
 * - Grants 1 Ascension Coin and increments Ascension count.
 * - Keeps only `twin`, `omega`, `novel`, `anomaly` Chibis (+ their Stars), Index, Achievements, Tower endless unlock, and Ascension data.
 * - Resets Worlds, Cash, Gems, Research, Pickaxes, Relics, Chest/Bag Ores, Enchants, and non-4-tier Chibis.
 * - Auto-equips up to 5 kept Chibis (or grants 1x `astral-recruit` fallback on slot 0 to prevent softlock).
 */
export function performAscensionRebirthDomain(
  ctx: AscensionDomainContext,
  emit: () => void = () => {}
): boolean {
  if (!canPerformAscensionDomain(ctx)) return false;

  ctx.ascensionCount += 1;
  ctx.ascensionCoins += ASCENSION_COINS_PER_REBIRTH;

  // Filter kept Chibis (merge kept chestMiners into bag miners so nothing is lost)
  const nextMiners: Record<string, number> = {};
  const nextStars: Record<string, number> = {};
  for (const [id, count] of Object.entries(ctx.miners)) {
    if (count > 0 && isAscensionKeptChibi(id)) {
      nextMiners[id] = (nextMiners[id] || 0) + count;
    }
  }
  for (const [id, count] of Object.entries(ctx.chestMiners)) {
    if (count > 0 && isAscensionKeptChibi(id)) {
      nextMiners[id] = (nextMiners[id] || 0) + count;
    }
  }
  for (const [id, star] of Object.entries(ctx.chibiStars)) {
    if ((nextMiners[id] || 0) > 0 && star > 1) {
      nextStars[id] = star;
    }
  }

  // Reset run resources
  ctx.unlockedWorlds = ['underground'];
  ctx.activeWorldId = 'underground';
  ctx.cash = 0;
  ctx.gems = 0;
  ctx.researchLevels = createEmptyResearchLevels();
  ctx.miners = nextMiners;
  ctx.chestMiners = {};
  ctx.ores = {};
  ctx.chestOres = {};
  ctx.others = {};
  ctx.chibiStars = nextStars;
  ctx.ownedPickaxes = { starter: 1 };
  ctx.ownedEnchants = {};
  ctx.enchantDice = 0;
  ctx.craftedRelics.clear();
  ctx.equippedRelics = [];
  ctx.activeBoosts = {};
  ctx.bounties = [];
  ctx.stashedUnits = {};
  ctx.hotbar = Array(9).fill(null);
  ctx.plotMiners = Array(STAGE_PEDESTAL_COUNT).fill(null);
  ctx.plotUnits = Array(STAGE_PEDESTAL_COUNT).fill(null);
  ctx.selectedHotbarSlot = 0;
  ctx.teamPresets = ctx.teamPresets.map((preset) =>
    preset.map((id) => (id && (nextMiners[id] || 0) > 0 ? id : null))
  );

  // Auto-deploy unique kept Chibis first (up to 5 pads, sorted by strength) so duplicates stay spare for Commander/Star-Up
  const uniqueKeptList: Array<{ id: string; baseDps: number }> = [];
  for (const [id, count] of Object.entries(nextMiners)) {
    const def = getChibiById(id);
    if (!def || count <= 0) continue;
    uniqueKeptList.push({ id, baseDps: def.baseDps });
  }
  uniqueKeptList.sort((a, b) => b.baseDps - a.baseDps);

  if (uniqueKeptList.length === 0) {
    ctx.miners['astral-recruit'] = 1;
    ctx.plotMiners[0] = 'astral-recruit';
    ctx.plotUnits[0] = ctx.createPlotUnit('astral-recruit');
    ctx.hotbar[0] = 'astral-recruit';
  } else {
    const deployCount = Math.min(STAGE_PEDESTAL_COUNT, uniqueKeptList.length);
    for (let i = 0; i < deployCount; i++) {
      const id = uniqueKeptList[i].id;
      ctx.plotMiners[i] = id;
      ctx.plotUnits[i] = ctx.createPlotUnit(id);
    }
    for (let i = 0; i < Math.min(9, uniqueKeptList.length); i++) {
      ctx.hotbar[i] = uniqueKeptList[i].id;
    }
  }

  // Validate Commander Slot ownership after auto-deploy
  if (ctx.commanderChibiId) {
    const owned = ctx.miners[ctx.commanderChibiId] || 0;
    const placed = ctx.plotMiners.filter((id) => id === ctx.commanderChibiId).length;
    if (!ctx.ascensionUnlocks.has('commander_slot') || owned <= placed) {
      ctx.commanderChibiId = null;
    }
  }

  emit();
  return true;
}
