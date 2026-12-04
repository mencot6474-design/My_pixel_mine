import { getOresByWorld, type OreDef, type WorldId } from './GameData';
import { type PitEventKind } from './PitEventsDomain';
import { type WeatherId } from './WeatherData';
import { type MineWorldPalette, type OreVariantKey, WORLD_PALETTES } from './WorldPalettes';

export const BASE_ORE_HP = 2_500;
export const METEOR_HP_MULT = 375;
export const BASE_ORE_RESPAWN_SEC = 3.5;

export function resolveWorldIdFromPalette(palette: MineWorldPalette): WorldId {
  for (const [id, p] of Object.entries(WORLD_PALETTES) as Array<[WorldId, MineWorldPalette]>) {
    if (p === palette) return id;
  }
  return 'underground';
}

export function pickWorldOreForVariant(worldId: WorldId, variantKey: OreVariantKey): OreDef {
  const ores = getOresByWorld(worldId);
  const pool =
    ores.length <= 5
      ? variantKey === 'geode'
        ? ores.slice(Math.max(0, ores.length - 2))
        : variantKey === 'vein'
          ? ores.slice(1, Math.min(ores.length, 4))
          : ores.slice(0, 2)
      : variantKey === 'geode'
        ? ores.slice(5, 8)
        : variantKey === 'vein'
          ? ores.slice(2, 5)
          : ores.slice(0, 2);
  const list = pool.length > 0 ? pool : ores;
  return list[Math.floor(Math.random() * list.length)] ?? ores[0];
}

/** Computes dynamic minimum Meteor HP from current team DPS. */
export function computeMeteorDynamicHp(totalPlotDps: number): number {
  return Math.max(100, Math.round(totalPlotDps * 45 * 0.75));
}

export interface DamageableOreState {
  hp: number;
  alive: boolean;
}

export interface PureOreHitResult {
  broken: boolean;
  dmgDealt: number;
}

const BARRAGE_PACED_SHARES = [
  0.08 / 1.0,
  0.1 / 0.92,
  0.11 / 0.82,
  0.13 / 0.71,
  0.15 / 0.58,
  0.18 / 0.43,
] as const;

/** Applies pure damage to a pit ore node and returns hit/break status. */
export function applyNodeDamagePure(
  node: DamageableOreState,
  dmg: number,
  preventBreak = false,
  beatIndex?: number
): PureOreHitResult | null {
  if (!node.alive || node.hp <= 0 || dmg <= 0) return null;
  if (preventBreak) {
    if (node.hp <= 1) {
      return { broken: false, dmgDealt: 0 };
    }
    let maxAllowed = node.hp - 1;
    if (beatIndex !== undefined && beatIndex >= 0 && beatIndex < BARRAGE_PACED_SHARES.length && dmg >= node.hp) {
      const paced = Math.max(1, Math.floor(node.hp * BARRAGE_PACED_SHARES[beatIndex]));
      maxAllowed = Math.min(maxAllowed, paced);
    }
    const dmgDealt = Math.min(maxAllowed, dmg);
    node.hp = Math.max(1, node.hp - dmgDealt);
    return { broken: false, dmgDealt };
  }
  const dmgDealt = Math.min(node.hp, dmg);
  node.hp = Math.max(0, node.hp - dmg);
  if (node.hp > 0) {
    return { broken: false, dmgDealt };
  }

  node.alive = false;
  return { broken: true, dmgDealt };
}

export interface PriorityOreCandidate {
  id: number;
  alive: boolean;
  hp: number;
  pitEventKind: PitEventKind | null;
}

/**
 * Resolves the highest-priority alive Pit node for Focus Target:
 * Weather Meteor (999) > player-selected preferred node > active Pit Event > highest-HP node.
 */
export function resolvePriorityOreNodeId(
  nodes: readonly PriorityOreCandidate[],
  meteorAlive: boolean,
  preferredNodeId: number | null
): number | null {
  if (meteorAlive) return 999;
  if (preferredNodeId !== null) {
    const preferred = nodes.find((n) => n.id === preferredNodeId && n.alive && n.hp > 0);
    if (preferred) return preferred.id;
  }
  const eventNode = nodes.find((n) => n.alive && n.hp > 0 && n.pitEventKind !== null);
  if (eventNode) return eventNode.id;

  let best: PriorityOreCandidate | null = null;
  for (const n of nodes) {
    if (!n.alive || n.hp <= 0) continue;
    if (!best || n.hp > best.hp) best = n;
  }
  return best ? best.id : null;
}

export interface OreHitResult {
  broken: boolean;
  variantKey: OreVariantKey;
  dmgDealt: number;
  excessDmg?: number;
  isMeteor?: boolean;
  meteorWeatherId?: WeatherId;
  pitEventKind?: PitEventKind;
  isPerfect?: boolean;
}
