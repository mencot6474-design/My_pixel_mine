import { assetUrl } from '../game/AssetUrl';
import { ENCHANTS, GEM_SHOP_ITEMS, ItemRarity, ORES, PICKAXES, WEATHER_ORES } from '../game/GameData';
import type { ResearchIconKind } from '../game/ResearchData';
import { WEATHERS, type WeatherId } from '../game/WeatherData';

export type Hud3dIconKey =
  | 'shops'
  | 'shopBasket'
  | 'hourglass'
  | 'indexBook'
  | 'gem'
  | 'backpack'
  | 'daily'
  | 'chest'
  | 'quest'
  | 'trade'
  | 'sparkle'
  | 'pickaxe'
  | 'stats'
  | 'mutation'
  | 'enchant'
  | 'lock'
  | 'tower'
  | 'other_gems'
  | 'other_scroll'
  | 'other_potion'
  | 'other_charm';

const PICKAXE_ART_IDS = new Set(PICKAXES.map((p) => p.id));
const POTION_ART_IDS = new Set(GEM_SHOP_ITEMS.map((item) => item.id));
const ENCHANT_ART_IDS = new Set(ENCHANTS.map((e) => e.id));
const WEATHER_ART_IDS = new Set<WeatherId>(WEATHERS.map((w) => w.id));
const HUD_ART_KEYS = new Set([
  'shops',
  'shopBasket',
  'hourglass',
  'indexBook',
  'gem',
  'backpack',
  'chest',
  'sparkle',
  'daily',
  'quest',
  'trade',
  'tower',
  'stats',
  'mutation',
  'enchant',
  'lock',
]);
const ORE_ART_IDS = new Set([...ORES.map((o) => o.id), ...WEATHER_ORES.map((o) => o.id)]);

function hudWebpImg(path: string, sizePx: number, alt: string, extraClass = ''): string {
  const cls = extraClass ? `mam-3d-icon ${extraClass}` : 'mam-3d-icon';
  const artUrl = assetUrl(path);
  return `<img class="${cls}" src="${artUrl}" width="${sizePx}" height="${sizePx}" style="width:${sizePx}px;height:${sizePx}px;object-fit:contain;" alt="${alt}" draggable="false" />`;
}

/** Renders a Sticker-Pop generated WebP icon from `public/hud/<file>.webp`. */
export function stickerIconHtml(file: string, sizePx = 22, alt = '', extraClass = 'shrink-0'): string {
  return hudWebpImg(`/hud/${file}.webp`, sizePx, alt, extraClass);
}

export function oreIconSvg(
  _color: string,
  _secondary: string,
  _rarity: ItemRarity = 'common',
  idSeed = '',
  oreId = ''
): string {
  const inferredId = oreId || (idSeed.includes('_') ? idSeed.slice(idSeed.lastIndexOf('_') + 1) : idSeed);
  if (ORE_ART_IDS.has(inferredId)) {
    return hudWebpImg(`/ores/${inferredId}.webp`, 64, inferredId);
  }
  return hudWebpImg('/ores/coalite.webp', 64, inferredId || 'Ore');
}

export function otherItemSvg(kind: 'scroll' | 'gems' | 'potion' | 'charm', _color: string): string {
  if (kind === 'gems') return hudWebpImg('/hud/gem.webp', 60, 'Gems');
  if (kind === 'scroll') return hudWebpImg('/hud/quest.webp', 60, 'Scroll');
  if (kind === 'charm') return hudWebpImg('/relics/starwell_crown.webp', 60, 'Charm');
  return hudWebpImg('/potions/character-luck-potion.webp', 60, 'Potion');
}

export function towerIconHtml(sizePx = 22): string {
  return hudWebpImg('/hud/tower.webp', sizePx, 'Gem Tower', 'shrink-0');
}

export function riftShardIconHtml(sizePx = 18, alt = 'Rift Shard'): string {
  return hudWebpImg('/hud/rift_shard.webp', sizePx, alt, 'shrink-0');
}

/** Crisp crimson-gold Omega crest icon for Victory/Forge slots, Duel Sanctum modal plaque, and Plaza dock button. */
export function omegaCrestIconHtml(sizePx = 22): string {
  return stickerIconHtml('omega_crest', sizePx, 'Omega Crest', 'shrink-0');
}

/** Sticker-Pop Boss Key WebP icon for Omega Duel Sanctum and Tower key pills. */
export function bossKeyIconHtml(sizePx = 15): string {
  return stickerIconHtml('boss_key', sizePx, 'Boss Key', 'shrink-0');
}

export function hudIconHtml(key: Hud3dIconKey, sizePx: number, alt = ''): string {
  if (key === 'pickaxe') {
    return pickaxeIconHtml('sunwheel', sizePx, alt || 'Pickaxe');
  }
  if (key === 'other_gems') return hudWebpImg('/hud/gem.webp', sizePx, alt || 'Gems');
  if (key === 'other_scroll') return hudWebpImg('/hud/quest.webp', sizePx, alt || 'Scroll');
  if (key === 'other_charm') return hudWebpImg('/relics/starwell_crown.webp', sizePx, alt || 'Charm');
  if (key === 'other_potion') return hudWebpImg('/potions/character-luck-potion.webp', sizePx, alt || 'Potion');
  const safeKey = HUD_ART_KEYS.has(key) ? key : 'sparkle';
  return hudWebpImg(`/hud/${safeKey}.webp`, sizePx, alt);
}

export function pickaxeIconHtml(pickaxeId: string, sizePx: number, alt = 'Pickaxe'): string {
  const safeId = PICKAXE_ART_IDS.has(pickaxeId) ? pickaxeId : 'starter';
  return hudWebpImg(`/pickaxes/${safeId}.webp`, sizePx, alt);
}

export function gemPotionIconHtml(potionId: string, sizePx: number, alt = 'Potion', _color = '#38bdf8'): string {
  if (POTION_ART_IDS.has(potionId)) {
    return hudWebpImg(`/potions/${potionId}.webp`, sizePx, alt);
  }
  return hudWebpImg('/potions/character-luck-potion.webp', sizePx, alt);
}

export function enchantAuraIconHtml(enchantId: string, _color: string, sizePx: number, alt = 'Aura'): string {
  if (ENCHANT_ART_IDS.has(enchantId)) {
    return hudWebpImg(`/enchants/${enchantId}.webp`, sizePx, alt);
  }
  return hudWebpImg('/hud/enchant.webp', sizePx, alt);
}

export function enchantDiceIconHtml(sizePx = 34): string {
  return hudWebpImg('/enchants/enchant_dice.webp', sizePx, 'Dice', 'shrink-0');
}

export function weatherIconHtml(weatherId: WeatherId, sizePx = 38, alt = 'Weather'): string {
  const safeId = WEATHER_ART_IDS.has(weatherId) ? weatherId : 'celestial';
  return hudWebpImg(`/weathers/${safeId}.webp`, sizePx, alt);
}

const RESEARCH_ART_FILE_MAP: Record<ResearchIconKind, string> = {
  strike: 'strike',
  pickaxePower: 'chibi_power',
  oreDeposit: 'ore_deposit',
  crystalVein: 'ore_output',
  oreValue: 'ore_value',
  gemGain: 'find_chance',
  crack: 'crack',
  speedPlay: 'respawn_speed',
  toughness: 'dense_ore',
  clover: 'ore_luck',
  goldClover: 'char_luck',
  luckAura: 'char_luck',
  oreVein: 'find_chance',
  chestCap: 'chest_cap',
  geode: 'world_mastery',
  worldMastery: 'world_mastery',
};

export function researchIconHtml(kind: ResearchIconKind, sizePx: number, _accent = '#38bdf8'): string {
  if (kind === 'gemGain') {
    return hudWebpImg('/hud/gem.webp', sizePx, kind);
  }
  const file = RESEARCH_ART_FILE_MAP[kind] ?? 'ore_deposit';
  return hudWebpImg(`/research/${file}.webp`, sizePx, kind);
}

export function meteorIconHtml(weatherId: WeatherId = 'celestial', sizePx = 20, alt = 'Meteor'): string {
  return hudWebpImg(`/meteors/${weatherId}.webp`, sizePx, alt, 'shrink-0');
}

export function spireCoinIconHtml(sizePx = 18): string {
  return stickerIconHtml('spire_coin', sizePx, 'Spire Coin', 'shrink-0');
}

const TOWER_BLESSING_ART_MAP: Readonly<Record<string, string>> = {
  'astral-surge': '/hud/blessing_astral_surge.webp',
  'gem-magnet': '/hud/blessing_gem_magnet.webp',
  'chrono-shard': '/hud/blessing_chrono_shard.webp',
  'breaker-click': '/hud/blessing_breaker_click.webp',
  'overkill-splash': '/hud/blessing_overkill_splash.webp',
  'chain-spark': '/hud/blessing_chain_spark.webp',
  'crit-burst': '/hud/focus_reticle.webp',
  'boss-slayer': '/hud/blessing_boss_slayer.webp',
  'dice-hunter': '/hud/blessing_dice_hunter.webp',
  'tempo-surge': '/hud/blessing_tempo_surge.webp',
  'prismatic-echo': '/ores/prismarine.webp',
  'cursed-greed': '/ores/bloodmoonite.webp',
};

export function towerBlessingIconHtml(blessingId: string, sizePx = 24): string {
  const path = TOWER_BLESSING_ART_MAP[blessingId] ?? '/hud/sparkle.webp';
  const artUrl = assetUrl(path);
  return `<img class="mam-3d-icon shrink-0" src="${artUrl}" width="${sizePx}" height="${sizePx}" style="width:${sizePx}px;height:${sizePx}px;object-fit:contain;" data-blessing-icon="${blessingId}" alt="${blessingId}" draggable="false" />`;
}
