import { assetUrl } from '../game/AssetUrl';

export type OmegaBattleIconKind =
  | 'retreat'
  | 'timer'
  | 'bossCrown'
  | 'skyDrop'
  | 'invulAegis'
  | 'armorShield'
  | 'clashBlades'
  | 'parryClash'
  | 'crackShield'
  | 'breakBolt'
  | 'shatterPrism'
  | 'squadPower'
  | 'trophyStar';

const OMEGA_BATTLE_ART_MAP: Readonly<Record<OmegaBattleIconKind, string>> = {
  retreat: '/hud/rebirth_cycle.webp',
  timer: '/hud/blessing_chrono_shard.webp',
  bossCrown: '/hud/blessing_boss_slayer.webp',
  skyDrop: '/meteors/celestial.webp',
  invulAegis: '/hud/squad_shield.webp',
  armorShield: '/relics/overlord_sigil.webp',
  clashBlades: '/hud/omega_crest.webp',
  parryClash: '/hud/omega_crest.webp',
  crackShield: '/hud/focus_reticle.webp',
  breakBolt: '/hud/burst_sync.webp',
  shatterPrism: '/ores/prismarine.webp',
  squadPower: '/hud/dps_sword.webp',
  trophyStar: '/hud/trophy_gold.webp',
};

/** Renders a stylized Sticker-Pop WebP icon for Omega Boss battle & Endgame HUDs. */
export function omegaBattleIconHtml(
  kind: OmegaBattleIconKind,
  sizePx = 16,
  extraClass = ''
): string {
  const cls = extraClass ? `mam-3d-icon shrink-0 ${extraClass}` : 'mam-3d-icon shrink-0';
  const artUrl = assetUrl(OMEGA_BATTLE_ART_MAP[kind]);
  return `<img class="${cls}" src="${artUrl}" width="${sizePx}" height="${sizePx}" style="width:${sizePx}px;height:${sizePx}px;object-fit:contain;" data-omega-icon="${kind}" alt="${kind}" draggable="false" />`;
}
