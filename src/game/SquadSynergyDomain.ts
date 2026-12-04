import { type ChibiRarity, getChibiById } from './ChibiCatalog';

export interface SquadSynergyBadge {
  id: string;
  title: string;
  desc: string;
  color: string;
}

export interface SquadSynergySummary {
  primaryTitle: string;
  badges: SquadSynergyBadge[];
  dmgPct: number;
  critChanceBonus: number;
  critDmgBonus: number;
  oreDropPct: number;
  feverChargePct: number;
  bossDmgPct: number;
}

/**
 * Evaluates cross-tier & composition Squad Synergies across the 5 active pedestals
 * (plus an unlocked HUD Commander when present).
 */
export function evaluateSquadSynergy(
  plotMiners: readonly (string | null)[],
  commanderChibiId: string | null = null
): SquadSynergySummary {
  const activeIds = [...plotMiners, commanderChibiId].filter(
    (id): id is string => typeof id === 'string' && id.length > 0
  );
  const rarities = new Set<ChibiRarity>();
  let twinNovelCount = 0;
  let omegaAnomalyCount = 0;

  for (const id of activeIds) {
    const def = getChibiById(id);
    if (!def) continue;
    rarities.add(def.rarity);
    if (def.rarity === 'twin' || def.rarity === 'novel') twinNovelCount++;
    if (def.rarity === 'omega' || def.rarity === 'anomaly') omegaAnomalyCount++;
  }

  const badges: SquadSynergyBadge[] = [];
  let dmgPct = 0;
  let critChanceBonus = 0;
  let critDmgBonus = 0;
  let oreDropPct = 0;
  let feverChargePct = 0;
  let bossDmgPct = 0;

  const hasApexQuad =
    rarities.has('twin') &&
    rarities.has('novel') &&
    rarities.has('omega') &&
    rarities.has('anomaly');

  if (hasApexQuad) {
    badges.push({
      id: 'singularity_apex',
      title: 'Singularity Apex',
      desc: 'Twin + Novel + Omega + Anomaly: +45% Squad DMG, +15% Crit, +25% Crit DMG',
      color: '#a855f7',
    });
    dmgPct += 0.45;
    critChanceBonus += 0.15;
    critDmgBonus += 0.25;
  } else if (rarities.size >= 4) {
    badges.push({
      id: 'prismatic_quartet',
      title: 'Prismatic Quartet',
      desc: '4+ Distinct Tiers: +28% Squad DMG, +8% Crit Chance',
      color: '#38bdf8',
    });
    dmgPct += 0.28;
    critChanceBonus += 0.08;
  } else if (rarities.size >= 3) {
    badges.push({
      id: 'vanguard_trio',
      title: 'Vanguard Trio',
      desc: '3+ Distinct Tiers: +15% Squad DMG',
      color: '#4ade80',
    });
    dmgPct += 0.15;
  }

  if (twinNovelCount >= 2) {
    badges.push({
      id: 'twin_resonance',
      title: 'Binary Resonance',
      desc: '2+ Twin/Novel: +8% Crit Chance & +15% Fever Charge',
      color: '#fbbf24',
    });
    critChanceBonus += 0.08;
    feverChargePct += 0.15;
  }

  if (omegaAnomalyCount >= 2) {
    badges.push({
      id: 'boss_breakers',
      title: 'Boss Breakers',
      desc: '2+ Omega/Anomaly: +30% Crit DMG & +20% Tower/Boss DMG',
      color: '#ef4444',
    });
    critDmgBonus += 0.3;
    bossDmgPct += 0.2;
  }

  return {
    primaryTitle: badges[0]?.title ?? 'No Synergy',
    badges,
    dmgPct,
    critChanceBonus,
    critDmgBonus,
    oreDropPct,
    feverChargePct,
    bossDmgPct,
  };
}
