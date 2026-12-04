import type { WorldId } from './GameData';
import {
  ABYSSAL_NODES,
  CHRONO_NODES,
  CRYSTAL_NODES,
  ELYSIUM_NODES,
  MAGMA_NODES,
  NIGHTMARE_NODES,
  RUINS_NODES,
  SINGULARITY_NODES,
  SOLARIS_NODES,
  STARWELL_NODES,
  UNDERGROUND_NODES,
  VOIDREACH_NODES,
} from './ResearchWorldNodesData';

export type ResearchTreeId = 'core' | WorldId;

export type ResearchEffectType =
  | 'chibiCritChancePct'
  | 'chibiCritDmgPct'
  | 'feverChargePct'
  | 'minerDmgPct'
  | 'oreOutputPct'
  | 'denseOreScale'
  | 'respawnSpeedPct'
  | 'findChancePct'
  | 'oreLuckPct'
  | 'charLuckPct'
  | 'oreValuePct'
  | 'gemGainPct'
  | 'extraOreNodes'
  | 'chestCapacityFlat';

export const DENSE_ORE_HP_MULT = 10;
export const DENSE_ORE_DROP_MULT = 3;

export type ResearchIconKind =
  | 'strike'
  | 'clover'
  | 'goldClover'
  | 'oreDeposit'
  | 'oreVein'
  | 'crystalVein'
  | 'geode'
  | 'speedPlay'
  | 'crack'
  | 'toughness'
  | 'pickaxePower'
  | 'oreValue'
  | 'gemGain'
  | 'chestCap'
  | 'luckAura'
  | 'worldMastery';

export interface ResearchNodeDef {
  id: string;
  treeId: ResearchTreeId;
  name: string;
  maxLevel: number;
  row: number;
  col: number;
  requires: readonly string[];
  icon: ResearchIconKind;
  effectType: ResearchEffectType;
  perLevel: number;
  baseCost: number;
  costMult: number;
  descTemplate: string;
}

export interface ResearchTreeMeta {
  id: ResearchTreeId;
  title: string;
  subtitle: string;
  global: boolean;
  cols: number;
  rows: number;
}

export const RESEARCH_TREE_META: Record<ResearchTreeId, ResearchTreeMeta> = {
  core: {
    id: 'core',
    title: 'Core',
    subtitle: 'Active in all worlds',
    global: true,
    cols: 3,
    rows: 6,
  },
  underground: {
    id: 'underground',
    title: 'The Underground',
    subtitle: 'World 1 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  crystal: {
    id: 'crystal',
    title: 'Crystal Caves',
    subtitle: 'World 2 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  magma: {
    id: 'magma',
    title: 'Magma Hollows',
    subtitle: 'World 3 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  ruins: {
    id: 'ruins',
    title: 'Ancient Ruins',
    subtitle: 'World 4 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  astral: {
    id: 'astral',
    title: 'Voidreach',
    subtitle: 'World 5 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  starwell: {
    id: 'starwell',
    title: 'Starwell',
    subtitle: 'World 6 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  abyssal: {
    id: 'abyssal',
    title: 'Abyssal Biolume',
    subtitle: 'World 7 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  chrono: {
    id: 'chrono',
    title: 'Chrono Nexus',
    subtitle: 'World 8 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  solaris: {
    id: 'solaris',
    title: 'Solaris Sanctum',
    subtitle: 'World 9 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  elysium: {
    id: 'elysium',
    title: 'Elysium Core',
    subtitle: 'World 10 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  nightmare: {
    id: 'nightmare',
    title: 'Nightmare Hollow',
    subtitle: 'World 11 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
  singularity: {
    id: 'singularity',
    title: 'Eclipse Singularity',
    subtitle: 'World 12 • Isolated',
    global: false,
    cols: 5,
    rows: 4,
  },
};

function fmtBonusNumber(val: number): string {
  if (val >= 1e15) return `${(val / 1e15).toFixed(val % 1e15 === 0 ? 0 : 1)}Qa`;
  if (val >= 1e12) return `${(val / 1e12).toFixed(val % 1e12 === 0 ? 0 : 1)}T`;
  if (val >= 1e9) return `${(val / 1e9).toFixed(val % 1e9 === 0 ? 0 : 1)}B`;
  if (val >= 1e6) return `${(val / 1e6).toFixed(val % 1e6 === 0 ? 0 : 1)}M`;
  if (val >= 1e3) return `${(val / 1e3).toFixed(val % 1e3 === 0 ? 0 : 1)}K`;
  return String(Math.round(val));
}

export function formatNodeEffectLine(node: ResearchNodeDef, level: number): string {
  const effectiveLvl = Math.max(1, level);
  const total = node.perLevel * effectiveLvl;
  const pct = Math.round(total * 100);
  const pctStr = pct >= 1000 ? fmtBonusNumber(pct) : String(pct);
  switch (node.effectType) {
    case 'chibiCritChancePct':
      return `+${(total * 100).toFixed(1).replace(/\.0$/, '')}% Chibi crit chance`;
    case 'chibiCritDmgPct':
      return `+${pctStr}% Chibi crit DMG`;
    case 'feverChargePct':
      return `+${pctStr}% Fever charge rate`;
    case 'minerDmgPct':
      return `+${pctStr}% miner damage`;
    case 'oreOutputPct':
      return `+${pctStr}% ore drops`;
    case 'denseOreScale': {
      const hpMult = Math.pow(DENSE_ORE_HP_MULT, effectiveLvl);
      const dropMult = Math.pow(DENSE_ORE_DROP_MULT, effectiveLvl);
      return `Ore HP ×${fmtBonusNumber(hpMult)} • Ore Drops ×${fmtBonusNumber(dropMult)}`;
    }
    case 'respawnSpeedPct':
      return `+${pctStr}% rock respawn speed`;
    case 'findChancePct':
      return `+${(total * 100).toFixed(1).replace(/\.0$/, '')}% miner & gem find`;
    case 'oreLuckPct':
      return `+${pctStr}% luck for rare ores`;
    case 'charLuckPct':
      return `+${pctStr}% luck for rare miners`;
    case 'oreValuePct':
      return `+${pctStr}% ore sell value`;
    case 'gemGainPct':
      return `+${pctStr}% gems from rocks`;
    case 'extraOreNodes':
      return `+${Math.round(total)} ore nodes`;
    case 'chestCapacityFlat':
      return `+${fmtBonusNumber(total)} chest capacity`;
  }
}

export function getNodeNextCost(node: ResearchNodeDef, currentLevel: number): number {
  if (currentLevel >= node.maxLevel) return 0;
  return Math.round(node.baseCost * Math.pow(node.costMult, currentLevel));
}

// ============================================================================
// CORE (Global across all worlds — Chibi combat mastery, economy & Fever tempo)
// ============================================================================
const CORE_NODES: readonly ResearchNodeDef[] = [
  // Col 0: Global Chibi Mastery & Fever Tempo
  {
    id: 'core-tempo-1',
    treeId: 'core',
    name: 'Swift Surge',
    maxLevel: 5,
    row: 0,
    col: 0,
    requires: [],
    icon: 'speedPlay',
    effectType: 'respawnSpeedPct',
    perLevel: 0.12,
    baseCost: 120,
    costMult: 2.0,
    descTemplate: 'Rocks respawn faster across all mining worlds.',
  },
  {
    id: 'core-crit-1',
    treeId: 'core',
    name: 'Precision Aura',
    maxLevel: 5,
    row: 1,
    col: 0,
    requires: ['core-tempo-1'],
    icon: 'crack',
    effectType: 'chibiCritChancePct',
    perLevel: 0.02,
    baseCost: 12_000,
    costMult: 2.1,
    descTemplate: 'Boosts Chibi critical strike chance across all worlds.',
  },
  {
    id: 'core-gems-1',
    treeId: 'core',
    name: 'Gem Resonance',
    maxLevel: 5,
    row: 2,
    col: 0,
    requires: ['core-crit-1'],
    icon: 'gemGain',
    effectType: 'gemGainPct',
    perLevel: 0.1,
    baseCost: 2_200_000,
    costMult: 2.2,
    descTemplate: 'Increases Gems earned from rocks across all worlds.',
  },
  {
    id: 'core-critdmg-1',
    treeId: 'core',
    name: 'Shatter Force',
    maxLevel: 5,
    row: 3,
    col: 0,
    requires: ['core-gems-1'],
    icon: 'pickaxePower',
    effectType: 'chibiCritDmgPct',
    perLevel: 0.25,
    baseCost: 350_000_000,
    costMult: 2.35,
    descTemplate: 'Amplifies Chibi critical strike damage globally.',
  },
  {
    id: 'core-fever-1',
    treeId: 'core',
    name: 'Overclock Dynamo',
    maxLevel: 5,
    row: 4,
    col: 0,
    requires: ['core-critdmg-1'],
    icon: 'geode',
    effectType: 'feverChargePct',
    perLevel: 0.15,
    baseCost: 35_000_000_000,
    costMult: 2.45,
    descTemplate: 'Charges Overclock Fever gauge faster across all mines.',
  },
  {
    id: 'core-apex-dmg-1',
    treeId: 'core',
    name: 'Sovereign Might',
    maxLevel: 5,
    row: 5,
    col: 0,
    requires: ['core-fever-1'],
    icon: 'worldMastery',
    effectType: 'minerDmgPct',
    perLevel: 3.5,
    baseCost: 5_000_000_000_000,
    costMult: 2.35,
    descTemplate: 'Apex global Chibi miner DPS surge across every world.',
  },

  // Col 1: Global Utility & Chibi Synergy Branch
  {
    id: 'core-find-1',
    treeId: 'core',
    name: "Prospector's Eye",
    maxLevel: 5,
    row: 1,
    col: 1,
    requires: ['core-tempo-1'],
    icon: 'oreVein',
    effectType: 'findChancePct',
    perLevel: 0.08,
    baseCost: 12_000,
    costMult: 2.5,
    descTemplate: 'Global boost to Chibi miner and Gem drop chances.',
  },
  {
    id: 'core-charluck-1',
    treeId: 'core',
    name: 'Chibi Magnetism',
    maxLevel: 5,
    row: 2,
    col: 1,
    requires: ['core-find-1'],
    icon: 'goldClover',
    effectType: 'charLuckPct',
    perLevel: 0.45,
    baseCost: 1_500_000,
    costMult: 2.7,
    descTemplate: 'Improves rare Chibi miner odds across all worlds.',
  },
  {
    id: 'core-output-1',
    treeId: 'core',
    name: 'Deep Extraction',
    maxLevel: 5,
    row: 3,
    col: 1,
    requires: ['core-charluck-1'],
    icon: 'crystalVein',
    effectType: 'oreOutputPct',
    perLevel: 0.4,
    baseCost: 250_000_000,
    costMult: 2.9,
    descTemplate: 'Increases ore drops from every rock across all worlds.',
  },
  {
    id: 'core-apex-1',
    treeId: 'core',
    name: 'Core Overdrive',
    maxLevel: 5,
    row: 4,
    col: 1,
    requires: ['core-output-1', 'core-luck-1'],
    icon: 'worldMastery',
    effectType: 'minerDmgPct',
    perLevel: 2.0,
    baseCost: 6_000_000_000,
    costMult: 2.6,
    descTemplate: 'Late-game global Chibi miner DPS surge across every world.',
  },

  // Col 2: Economy, Vault & Global Chibi Power Branch
  {
    id: 'core-chest-1',
    treeId: 'core',
    name: 'Vault Expansion I',
    maxLevel: 5,
    row: 0,
    col: 2,
    requires: [],
    icon: 'chestCap',
    effectType: 'chestCapacityFlat',
    perLevel: 4_000,
    baseCost: 400,
    costMult: 2.6,
    descTemplate: 'Expands your ore chest capacity globally.',
  },
  {
    id: 'core-power-1',
    treeId: 'core',
    name: 'Squad Resonance',
    maxLevel: 5,
    row: 1,
    col: 2,
    requires: ['core-chest-1'],
    icon: 'pickaxePower',
    effectType: 'minerDmgPct',
    perLevel: 0.65,
    baseCost: 25_000,
    costMult: 2.7,
    descTemplate: 'Global Chibi miner DPS boost across every world.',
  },
  {
    id: 'core-value-1',
    treeId: 'core',
    name: 'Global Appraisal',
    maxLevel: 5,
    row: 2,
    col: 2,
    requires: ['core-power-1'],
    icon: 'oreValue',
    effectType: 'oreValuePct',
    perLevel: 0.5,
    baseCost: 900_000,
    costMult: 2.9,
    descTemplate: 'Increases sell price of ores from every world.',
  },
  {
    id: 'core-luck-1',
    treeId: 'core',
    name: 'Astral Fortune',
    maxLevel: 5,
    row: 3,
    col: 2,
    requires: ['core-value-1'],
    icon: 'clover',
    effectType: 'oreLuckPct',
    perLevel: 0.6,
    baseCost: 50_000_000,
    costMult: 3.1,
    descTemplate: 'Permanent global ore luck across all worlds.',
  },
  {
    id: 'core-chest-2',
    treeId: 'core',
    name: 'Vault Expansion II',
    maxLevel: 7,
    row: 4,
    col: 2,
    requires: ['core-luck-1'],
    icon: 'chestCap',
    effectType: 'chestCapacityFlat',
    perLevel: 40_000,
    baseCost: 800_000_000,
    costMult: 2.2,
    descTemplate: 'Void-forged storage expansion up to +300K total Core capacity.',
  },
];

export const RESEARCH_NODES: readonly ResearchNodeDef[] = [
  ...CORE_NODES,
  ...UNDERGROUND_NODES,
  ...CRYSTAL_NODES,
  ...MAGMA_NODES,
  ...RUINS_NODES,
  ...VOIDREACH_NODES,
  ...STARWELL_NODES,
  ...ABYSSAL_NODES,
  ...CHRONO_NODES,
  ...SOLARIS_NODES,
  ...ELYSIUM_NODES,
  ...NIGHTMARE_NODES,
  ...SINGULARITY_NODES,
] as const;

export function getResearchNodesForTree(treeId: ResearchTreeId): readonly ResearchNodeDef[] {
  return RESEARCH_NODES.filter((n) => n.treeId === treeId);
}

export function getResearchNodeById(nodeId: string): ResearchNodeDef | undefined {
  return RESEARCH_NODES.find((n) => n.id === nodeId);
}

export function getResearchTreeMaxPoints(treeId: ResearchTreeId): number {
  let sum = 0;
  for (const n of RESEARCH_NODES) {
    if (n.treeId === treeId) sum += n.maxLevel;
  }
  return sum;
}
