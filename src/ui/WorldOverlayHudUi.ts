import { getChibiById } from '../game/ChibiCatalog';
import { OreHpScreen, PlotAnchorScreen, SceneMode } from '../game/StageContract';
import { STAGE_PEDESTAL_COUNT } from '../game/WorldPalettes';
import type { PlotLabelInfo } from '../game/StageContract';
import {
  AltarPedestalAnchor,
  FusionIngredientAnchor,
  ShopChibiBubbleAnchor,
  ShopStationAnchor,
  ShopStationId,
} from '../game/StageContract';
import { TowerOreBarScreen } from '../game/StageContract';
import { getEnchantById, getMinerRarity, getMutationById, RARITY_BORDER, type ItemRarity } from '../game/GameData';
import { GameSettings, gameSettings } from '../game/GameSettings';
import { GameState } from '../game/GameState';
import { fmtShort } from '../game/NumberFormat';
import { getWeatherById } from '../game/WeatherData';
import { PIT_EVENT_DEFS } from '../game/PitEventsDomain';
import { hudIconHtml, meteorIconHtml, omegaCrestIconHtml, pickaxeIconHtml, towerIconHtml } from './HudIcons';
import { ModalKind, renderRarityBadgeHtml, TW_SHOP_SIGN_BASE } from './HudShared';

export interface PlotLabelPayload {
  key: string;
  info: PlotLabelInfo | null;
}

/** Builds a cache key and 3D billboard label payload for a plot slot. */
export function buildPlotLabelPayload(state: GameState, slotIndex: number): PlotLabelPayload {
  const unit = state.getPlotUnit(slotIndex);
  const stats = state.getPlotUnitStats(slotIndex);
  const chibi = unit ? getChibiById(unit.chibiId) : null;
  if (!unit || !stats || !chibi) {
    return { key: '', info: null };
  }

  const rarity = getMinerRarity(chibi.id);
  const rarityLabel = rarity[0].toUpperCase() + rarity.slice(1);
  const mut = getMutationById(unit.mutationId);
  const enc = getEnchantById(unit.enchantId);
  const mutationLabel = mut.id !== 'normal' ? mut.name : '';
  const enchantLabel = enc ? enc.name : '';
  const dmgText = fmtShort(stats.dmg);
  const key = `${chibi.id}:${unit.damageLevel}:${rarity}:${mut.id}:${enc?.id ?? ''}:${dmgText}`;

  return {
    key,
    info: {
      name: chibi.name,
      level: unit.damageLevel,
      rarityLabel,
      rarityColor: RARITY_BORDER[rarity],
      mutationId: mut.id,
      mutationLabel,
      mutationColor: mut.color,
      mutationRainbow: mut.id === 'rainbow',
      enchantId: enc?.id ?? null,
      enchantLabel,
      enchantColor: enc?.color ?? '#fff',
      enchantRainbow: enc?.rarity === 'rainbow',
      dmgText,
    },
  };
}

/** Returns true when mine ore HP bars should be visible over the 3D scene. */
export function shouldShowMineOreBars(ctx: {
  sceneMode: SceneMode;
  inspectedSlot: number | null;
  activeModal: ModalKind;
  barCount: number;
}): boolean {
  return ctx.sceneMode === 'mine' && ctx.inspectedSlot === null && ctx.activeModal === 'none' && ctx.barCount > 0;
}

/** Returns true when Tower ore HP bars should be visible over the Tower arena. */
export function shouldShowTowerOreBars(ctx: {
  sceneMode: SceneMode;
  inspectedSlot: number | null;
  activeModal: ModalKind;
  pendingBlessings: boolean;
  barCount: number;
}): boolean {
  return (
    ctx.sceneMode === 'tower' &&
    ctx.inspectedSlot === null &&
    ctx.activeModal === 'none' &&
    !ctx.pendingBlessings &&
    ctx.barCount > 0
  );
}

function renderTickSpans(count: number): string {
  return `<div class="mam-ore-ticks" style="grid-template-columns:repeat(${count},1fr)" aria-hidden="true">${'<span></span>'.repeat(count)}</div>`;
}

function buildSingleMineOreBarHtml(b: OreHpScreen): string {
  if (b.isMeteor) {
    const wDef = getWeatherById(b.meteorWeatherId ?? 'light_rain');
    return `
      <div class="absolute flex flex-col items-center gap-1 pointer-events-none select-none" data-ore-bar="${b.id}" style="--mam-ore-glow:${wDef.glowColor}88">
        <div class="mam-ore-plaque is-meteor">
          <span class="w-5 h-5 rounded-lg border border-[#14111d] flex items-center justify-center shrink-0" style="background:linear-gradient(135deg,${wDef.glowColor},${wDef.accentColor})">
            ${meteorIconHtml(wDef.id, 14, wDef.name)}
          </span>
          <span class="text-[10.5px] font-black uppercase tracking-[0.06em] leading-none text-[#fff8e7]">${wDef.name}</span>
          <span class="mam-pill-xs rounded-md text-[8.5px] uppercase tracking-wider bg-[#fde047] text-[#14111d] border border-[#14111d]">Meteor</span>
        </div>
        <div class="mam-ore-track is-meteor w-[212px] @max-[720px]:w-[172px] h-[25px] rounded-xl">
          <div class="absolute inset-y-0 left-0 w-full origin-left will-change-transform transition-transform duration-[80ms] ease-linear" style="background:linear-gradient(90deg,${wDef.glowColor},${wDef.accentColor})" data-ore-fill="true">
            <div class="mam-ore-fill-stripes"></div>
          </div>
          <div class="mam-ore-gloss"></div>
          ${renderTickSpans(8)}
          <div class="relative z-[2] text-[11.5px] font-black tabular-nums tracking-wide text-white leading-none mam-outline-sm" data-ore-text="true"></div>
        </div>
      </div>
    `;
  }
  if (b.pitEventKind) {
    const ev = PIT_EVENT_DEFS[b.pitEventKind];
    const isGoldVein = b.pitEventKind === 'golden_vein';
    const grad = isGoldVein
      ? 'linear-gradient(90deg,#f59e0b 0%,#fde047 55%,#fbbf24 100%)'
      : 'linear-gradient(90deg,#0284c7 0%,#22d3ee 55%,#a5f3fc 100%)';
    const multTag = isGoldVein ? '5× DROPS' : '3× FEVER';
    const multBg = isGoldVein ? 'bg-[#fde047] text-[#14111d]' : 'bg-[#67e8f9] text-[#14111d]';
    const iconChar = isGoldVein ? '★' : '⚡';
    return `
      <div class="absolute flex flex-col items-center gap-1 pointer-events-none select-none" data-ore-bar="${b.id}" style="--mam-ore-glow:${ev.colorHex}8c">
        <div class="mam-ore-plaque">
          <span class="text-[10px] leading-none" style="color:${ev.colorHex}">${iconChar}</span>
          <span class="text-[9.5px] font-black uppercase tracking-[0.06em] leading-none text-[#fff8e7]">${ev.title}</span>
          <span class="mam-pill-xs rounded text-[8px] uppercase tracking-wider ${multBg} border border-[#14111d]">${multTag}</span>
        </div>
        <div class="mam-ore-track is-event w-[144px] @max-[720px]:w-[126px] h-[20px] rounded-lg">
          <div class="absolute inset-y-0 left-0 w-full origin-left will-change-transform transition-transform duration-[80ms] ease-linear" style="background:${grad}" data-ore-fill="true">
            <div class="mam-ore-fill-stripes"></div>
          </div>
          <div class="mam-ore-gloss"></div>
          ${renderTickSpans(5)}
          <div class="relative z-[2] text-[10.5px] font-black tabular-nums text-white leading-none mam-outline-sm" data-ore-text="true"></div>
        </div>
      </div>
    `;
  }
  const variantCls =
    b.variantKey === 'vein'
      ? 'is-vein-variant'
      : b.variantKey === 'geode'
        ? 'is-geode-variant'
        : '';
  const fillBg =
    b.variantKey === 'vein'
      ? 'linear-gradient(180deg,#6ee7b7 0%,#10b981 55%,#047857 100%)'
      : b.variantKey === 'geode'
        ? 'linear-gradient(180deg,#f9a8d4 0%,#d946ef 52%,#7e22ce 100%)'
        : 'linear-gradient(180deg,#7dd3fc 0%,#0ea5e9 55%,#0369a1 100%)';
  const variantPip =
    b.variantKey === 'vein'
      ? '<span class="relative z-[2] w-1.5 h-1.5 rounded-full bg-[#fef08a] border border-[#14111d] mr-1 shrink-0" aria-hidden="true"></span>'
      : b.variantKey === 'geode'
        ? '<span class="relative z-[2] w-1.5 h-1.5 rotate-45 bg-[#fde047] border border-[#14111d] mr-1 shrink-0" aria-hidden="true"></span>'
        : '';
  return `
    <div class="mam-ore-track ${variantCls} absolute w-[102px] h-[18px] rounded-lg" data-ore-bar="${b.id}" data-ore-variant="${b.variantKey}">
      <div class="absolute inset-y-0 left-0 w-full origin-left will-change-transform transition-transform duration-[80ms] ease-linear" style="background:${fillBg}" data-ore-fill="true"></div>
      <div class="mam-ore-gloss"></div>
      ${renderTickSpans(4)}
      ${variantPip}
      <div class="relative z-[2] text-[10px] font-black tabular-nums text-white leading-none mam-outline-sm" data-ore-text="true"></div>
    </div>
  `;
}

/** Builds overlay HTML for Mine Pit rock and weather meteor HP bars. */
export function buildMineOreBarsHtml(bars: OreHpScreen[]): string {
  return bars.map((b) => buildSingleMineOreBarHtml(b)).join('');
}

/** Builds overlay HTML for Tower Arena rock HP bars. */
export function buildTowerOreBarsHtml(bars: TowerOreBarScreen[]): string {
  return bars
    .map(
      (b) => `
          <div class="absolute flex flex-col items-center gap-1 pointer-events-none" data-tower-ore-bar="${b.index}">
            <div class="mam-pill-xs rounded-md bg-[#fff8e7] border-[1.5px] border-[#14111d] text-[10.5px] text-[#14111d]">${b.name}</div>
            <div class="w-[104px] h-[18px] rounded-md border-2 border-[#14111d] bg-[#1e293b] overflow-hidden relative flex items-center justify-center">
              <div class="absolute inset-y-0 left-0 w-full origin-left will-change-transform transition-transform duration-[60ms] ease-linear" style="background:linear-gradient(180deg,${b.color},${b.color}cc)" data-ore-fill="true"></div>
              <div class="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/30 to-transparent pointer-events-none z-[1]"></div>
              <div class="absolute inset-0 flex justify-evenly pointer-events-none z-[1]">
                <span class="w-px h-full bg-black/45"></span>
                <span class="w-px h-full bg-black/45"></span>
                <span class="w-px h-full bg-black/45"></span>
              </div>
              <div class="relative z-[2] text-[10px] font-black tabular-nums text-white leading-none mam-outline-sm" data-ore-text="true"></div>
            </div>
          </div>
        `
    )
    .join('');
}

function getShopSignStyle(id: ShopStationId): {
  bg: string;
  title: string;
  iconBg: string;
  glow: string;
  iconHtml: string;
} {
  switch (id) {
    case 'pickaxe':
      return {
        bg: 'bg-[#e0f2fe]',
        title: 'text-[#0369a1]',
        iconBg: 'bg-[#7dd3fc]',
        glow: 'rgba(56, 189, 248, 0.72)',
        iconHtml: pickaxeIconHtml('sunwheel', 20, 'Pickaxes'),
      };
    case 'sell':
      return {
        bg: 'bg-[#dcfce7]',
        title: 'text-[#15803d]',
        iconBg: 'bg-[#86efac]',
        glow: 'rgba(74, 222, 128, 0.72)',
        iconHtml: hudIconHtml('shopBasket', 20, 'Sell'),
      };
    case 'gems':
      return {
        bg: 'bg-[#fce7f3]',
        title: 'text-[#9d174d]',
        iconBg: 'bg-[#f9a8d4]',
        glow: 'rgba(244, 114, 182, 0.75)',
        iconHtml: hudIconHtml('gem', 19, 'Gems'),
      };
    case 'altar':
      return {
        bg: 'bg-[#f3e8ff]',
        title: 'text-[#6b21a8]',
        iconBg: 'bg-[#d8b4fe]',
        glow: 'rgba(192, 132, 252, 0.75)',
        iconHtml: hudIconHtml('enchant', 20, 'Altar'),
      };
    case 'tower':
      return {
        bg: 'bg-[#e0e7ff]',
        title: 'text-[#3730a3]',
        iconBg: 'bg-[#a5b4fc]',
        glow: 'rgba(129, 140, 248, 0.75)',
        iconHtml: towerIconHtml(20),
      };
    case 'omega-left':
      return {
        bg: 'bg-[#fee2e2]',
        title: 'text-[#991b1b]',
        iconBg: 'bg-[#fca5a5]',
        glow: 'rgba(239, 68, 68, 0.75)',
        iconHtml: omegaCrestIconHtml(20),
      };
    case 'omega-right':
      return {
        bg: 'bg-[#ede9fe]',
        title: 'text-[#5b21b6]',
        iconBg: 'bg-[#c4b5fd]',
        glow: 'rgba(168, 85, 247, 0.75)',
        iconHtml: omegaCrestIconHtml(20),
      };
    case 'forge':
    default:
      return {
        bg: 'bg-[#fef3c7]',
        title: 'text-[#9a3412]',
        iconBg: 'bg-[#fde047]',
        glow: 'rgba(249, 115, 22, 0.72)',
        iconHtml: hudIconHtml('sparkle', 19, 'Forge'),
      };
  }
}

/** Builds floating sign button HTML for Shop Plaza 2D stations. */
export function buildShopAnchorsHtml(anchors: ShopStationAnchor[]): string {
  return anchors
    .map((a) => {
      const st = getShopSignStyle(a.id);
      return `
          <button class="${TW_SHOP_SIGN_BASE}" data-shop-station="${a.id}" style="--mam-sign-glow:${st.glow}">
            <span class="mam-shop-badge-card relative inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-2xl border-[2.5px] border-[#14111d] ${st.bg} text-[#14111d] whitespace-nowrap">
              <span class="pointer-events-none absolute inset-x-1.5 top-[2px] h-[35%] rounded-t-xl bg-gradient-to-b from-white/60 to-transparent" aria-hidden="true"></span>
              <span class="mam-shop-badge-icon relative z-[1] w-7 h-7 rounded-xl border-2 border-[#14111d] ${st.iconBg} flex items-center justify-center shrink-0 [&>img]:w-[20px] [&>img]:h-[20px] [&>svg]:w-[18px] [&>svg]:h-[18px]" aria-hidden="true">${st.iconHtml}</span>
              <span class="relative z-[1] flex flex-col items-start text-left leading-none">
                <span class="text-[13.5px] leading-tight font-black ${st.title}">${a.title}</span>
                <span class="text-[10.5px] leading-tight font-bold text-[#334155]">${a.subtitle}</span>
              </span>
              <span class="mam-shop-badge-arrow relative z-[1] text-[15px] font-black leading-none ${st.title} opacity-65 pl-0.5" aria-hidden="true">&rsaquo;</span>
              <span class="pointer-events-none absolute left-1/2 -bottom-[6px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-r-[2.5px] border-b-[2.5px] border-[#14111d] ${st.bg}" aria-hidden="true"></span>
            </span>
          </button>
        `;
    })
    .join('');
}

function escapeOverlayHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeBubbleAccent(hex: string | undefined): string {
  return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#38bdf8';
}

/** Builds inner Sticker-Pop Deluxe dialogue bubble markup for a single Plaza Chibi. */
function buildSingleShopBubbleInnerHtml(b: ShopChibiBubbleAnchor): string {
  const accent = normalizeBubbleAccent(b.accentColor);
  const safeText = escapeOverlayHtml(b.text);
  const speakerHtml = b.speakerName
    ? `<div class="flex items-center justify-center gap-1 mb-[2px]">
         <span class="inline-block w-2 h-2 rounded-full border border-[#14111d] shrink-0" style="background:${accent}"></span>
         <span class="text-[9.5px] font-black uppercase tracking-[0.04em] text-[#475569] leading-none truncate max-w-[140px]">${escapeOverlayHtml(b.speakerName)}</span>
       </div>`
    : '';
  return `
    <div class="pointer-events-none pb-[8px]" style="transform:translate(-50%,-100%);">
      <div class="mam-plaza-bubble relative px-3 py-1.5 rounded-2xl border-[2.5px] border-[#14111d] text-[#14111d] shadow-[0_4px_0_#14111d,0_10px_20px_rgba(20,17,29,0.34)] max-w-[210px] text-center" style="background:linear-gradient(180deg,#fffdf8 0%,#fff3d6 100%);">
        <div class="relative z-[1]">
          ${speakerHtml}
          <div class="text-[11.5px] font-black leading-[1.18] tracking-[0.01em] break-words">${safeText}</div>
        </div>
        <span class="absolute left-1/2 -bottom-[8px] w-[13px] h-[13px] bg-[#fff3d6] border-r-[2.5px] border-b-[2.5px] border-[#14111d] shadow-[2px_2px_0_rgba(20,17,29,0.22)]" style="transform:translateX(-50%) rotate(45deg);"></span>
        <span class="absolute left-1/2 -bottom-[1px] w-[14px] h-[6px] bg-[#fff3d6] z-[1]" style="transform:translateX(-50%);"></span>
      </div>
    </div>
  `;
}

/** Builds floating dialogue bubble HTML above Shop Plaza NPC Chibis. */
export function buildShopChibiBubblesHtml(bubbles: ShopChibiBubbleAnchor[]): string {
  return bubbles
    .map(
      (b) => `
          <div class="absolute pointer-events-none" data-chibi-bubble="${escapeOverlayHtml(b.id)}">
            ${buildSingleShopBubbleInnerHtml(b)}
          </div>
        `
    )
    .join('');
}

/** Builds floating label pills directly below each Enchant Altar wheel medallion. */
export function buildAltarAnchorsHtml(anchors: AltarPedestalAnchor[]): string {
  return anchors
    .map((a) => {
      const tint = a.id === 'timeless' ? '#7dd3fc' : a.color;
      return `
          <div class="absolute -translate-x-1/2 -translate-y-[14%] text-center transition-transform duration-150 ease-out pointer-events-none [&.is-hi]:scale-[1.15] [&.is-hi]:z-10 ${a.highlighted ? 'is-hi' : ''}" data-altar-lbl="${a.id}">
            <div class="inline-flex flex-col items-center rounded-xl border-2 border-[#14111d] bg-[#171426]/95 px-2 py-[2px] shadow-[0_3px_0_#14111d] whitespace-nowrap ${a.highlighted ? 'ring-2 ring-[#fde047] shadow-[0_0_12px_rgba(253,224,71,0.72),0_3px_0_#14111d]' : ''}">
              <span class="text-[10.5px] font-black leading-[1.08] ${a.highlighted ? 'text-[#fde047]' : 'text-[#fff8e7]'}">${a.name}</span>
              <span class="text-[9px] font-black leading-[1.05] tabular-nums" style="color:${tint}">${a.chancePct}%</span>
            </div>
          </div>
        `;
    })
    .join('');
}

/** Builds floating ingredient name + progress count pills directly below Fusion Chamber orbs. */
export function buildFusionAnchorsHtml(anchors: FusionIngredientAnchor[]): string {
  return anchors
    .map(
      (a) => `
          <div class="absolute -translate-x-1/2 -translate-y-[10%] text-center pointer-events-none" data-fusion-lbl="${a.id}">
            <div class="inline-flex flex-col items-center min-w-[66px] rounded-xl border-2 border-[#14111d] bg-[#171426]/95 overflow-hidden shadow-[0_3px_0_#14111d] whitespace-nowrap">
              <span class="px-2 py-[2px] text-[10.5px] font-black leading-none text-white">${a.name}</span>
              <span class="w-full px-2 py-[2px] text-[9.5px] font-black leading-none tabular-nums text-white border-t border-[#14111d] ${
                a.ready ? 'bg-[#16a34a]' : 'bg-[#dc2626]'
              }">${a.countText}</span>
            </div>
          </div>
        `
    )
    .join('');
}

/** Coordinates all 3D-projected DOM overlay layers (ore bars, damage popups, shop signs/bubbles, altar labels, plot labels). */
export class WorldOverlayHudUi {
  private plotLayerEl: HTMLElement | null = null;
  private oreBarLayerEl: HTMLElement | null = null;
  private readonly oreBarCache = new Map<
    string,
    {
      wrap: HTMLElement;
      fill: HTMLElement | null;
      txt: HTMLElement | null;
      x: number;
      y: number;
      pct: string;
      text: string;
      lastTextAtMs: number;
    }
  >();
  private dmgLayerEl: HTMLElement | null = null;
  private shopLayerEl: HTMLElement | null = null;
  private shopBubbleLayerEl: HTMLElement | null = null;
  private omegaLayerEl: HTMLElement | null = null;
  private readonly lastPlotLabelKeys = new Map<number, string>();
  private readonly plotLabelCache = new Map<
    number,
    {
      el: HTMLElement;
      x: number;
      y: number;
    }
  >();
  private readonly mineOreBarNodes = new Map<number, { key: string; el: HTMLElement }>();
  private readonly shopNodeCache = new Map<string, { el: HTMLElement; x: number; y: number }>();
  private readonly shopBubbleCache = new Map<
    string,
    { el: HTMLElement; key: string; x: number; y: number; opacity: number }
  >();
  private readonly dmgNodePool: HTMLElement[] = [];
  private lastAutoDmgPopupAtMs = 0;
  private lastPlotLabelSyncAtMs = 0;

  constructor(
    private readonly state: GameState,
    private readonly getUiContext: () => {
      sceneMode: SceneMode;
      activeModal: ModalKind;
      inspectedSlot: number | null;
    },
    private readonly onOpenShopStation: (station: ShopStationId) => void,
    private readonly syncPlotLabelFn?: (slotIndex: number, info: PlotLabelInfo | null) => void,
    private readonly onTutorialPlotAnchor?: (x: number, y: number, visible: boolean) => void,
    private readonly onTutorialDomArrowSync?: () => void,
    private readonly settings: GameSettings = gameSettings
  ) {}

  public mountLayers(): void {
    this.plotLayerEl = document.createElement('div');
    this.plotLayerEl.id = 'plotOverlayLayer';
    this.plotLayerEl.className = 'fixed inset-0 pointer-events-none font-[var(--mam-font)] z-10';
    document.body.appendChild(this.plotLayerEl);

    this.oreBarLayerEl = document.createElement('div');
    this.oreBarLayerEl.id = 'oreBarLayer';
    this.oreBarLayerEl.className = 'fixed inset-0 pointer-events-none font-[var(--mam-font)] z-12';
    document.body.appendChild(this.oreBarLayerEl);

    this.dmgLayerEl = document.createElement('div');
    this.dmgLayerEl.id = 'dmgPopupLayer';
    this.dmgLayerEl.className =
      'fixed inset-0 pointer-events-none font-[var(--mam-font)] z-[15] overflow-hidden';
    this.dmgLayerEl.style.contain = 'layout style';
    document.body.appendChild(this.dmgLayerEl);

    this.shopLayerEl = document.createElement('div');
    this.shopLayerEl.id = 'shopOverlayLayer';
    this.shopLayerEl.className = 'fixed inset-0 pointer-events-none z-[16]';
    document.body.appendChild(this.shopLayerEl);

    this.shopBubbleLayerEl = document.createElement('div');
    this.shopBubbleLayerEl.id = 'shopBubbleLayer';
    this.shopBubbleLayerEl.className =
      'fixed inset-0 pointer-events-none z-[17] overflow-hidden';
    document.body.appendChild(this.shopBubbleLayerEl);

    this.omegaLayerEl = document.createElement('div');
    this.omegaLayerEl.id = 'omegaOverlayLayer';
    this.omegaLayerEl.className = 'fixed inset-0 pointer-events-none z-[18] overflow-hidden';
    document.body.appendChild(this.omegaLayerEl);
  }

  public resetPlotLayerKeysIfMineIdle(): void {
    const { sceneMode, activeModal, inspectedSlot } = this.getUiContext();
    if (this.plotLayerEl && activeModal === 'none' && inspectedSlot === null && sceneMode === 'mine') {
      this.plotLayerEl.dataset.keys = '';
    }
  }

  public clearTransientOverlays(): void {
    if (this.oreBarLayerEl) {
      this.oreBarLayerEl.innerHTML = '';
      this.oreBarLayerEl.dataset.keys = '';
      this.oreBarCache.clear();
      this.mineOreBarNodes.clear();
    }
    if (this.dmgLayerEl) {
      this.dmgLayerEl.innerHTML = '';
    }
    if (this.omegaLayerEl) {
      this.omegaLayerEl.innerHTML = '';
      this.omegaLayerEl.dataset.key = '';
    }
  }

  public syncSlotLabelToScene(slotIndex: number): void {
    const syncFn = this.syncPlotLabelFn;
    if (!syncFn) return;
    const payload = buildPlotLabelPayload(this.state, slotIndex);
    if (this.lastPlotLabelKeys.get(slotIndex) === payload.key) return;
    this.lastPlotLabelKeys.set(slotIndex, payload.key);
    syncFn(slotIndex, payload.info);
  }

  public syncAllPlotLabelsToScene(): void {
    for (let i = 0; i < STAGE_PEDESTAL_COUNT; i++) {
      this.syncSlotLabelToScene(i);
    }
  }

  public updatePlotAnchors(anchors: PlotAnchorScreen[]): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastPlotLabelSyncAtMs >= 250) {
      this.lastPlotLabelSyncAtMs = nowMs;
      this.syncAllPlotLabelsToScene();
    }

    if (this.plotLayerEl) {
      const { sceneMode, activeModal, inspectedSlot } = this.getUiContext();
      const showCombatBadges =
        sceneMode === 'mine' || sceneMode === 'tower' || sceneMode === 'omega' || sceneMode === 'rift';
      if (!showCombatBadges || activeModal !== 'none' || inspectedSlot !== null) {
        if (this.plotLayerEl.innerHTML !== '') {
          this.plotLayerEl.innerHTML = '';
          this.plotLayerEl.dataset.keys = '';
          this.plotLabelCache.clear();
        }
      } else {
        const items: Array<{
          slotIndex: number;
          rarity: ItemRarity;
          x: number;
          y: number;
        }> = [];
        for (const a of anchors) {
          if (!a.visible) continue;
          let resolvedRarity = a.rarity as ItemRarity | undefined;
          if (!resolvedRarity) {
            const unit = this.state.getPlotUnit(a.slotIndex);
            const chibi = unit ? getChibiById(unit.chibiId) : null;
            if (!unit || !chibi) continue;
            resolvedRarity = getMinerRarity(chibi.id);
          }
          items.push({
            slotIndex: a.slotIndex,
            rarity: resolvedRarity,
            x: Math.round(a.labelX),
            y: Math.round(a.labelY),
          });
        }
        const key = items.map((item) => `${item.slotIndex}:${item.rarity}`).join(',');
        if (this.plotLayerEl.dataset.keys !== key) {
          this.plotLayerEl.dataset.keys = key;
          this.plotLayerEl.innerHTML = items
            .map(
              (item) =>
                `<div class="absolute top-0 left-0 flex flex-col items-center leading-none pointer-events-none select-none will-change-transform origin-bottom" data-label-slot="${item.slotIndex}">${renderRarityBadgeHtml(item.rarity, '!ml-0')}</div>`
            )
            .join('');
          this.plotLabelCache.clear();
        }
        for (const item of items) {
          let cached = this.plotLabelCache.get(item.slotIndex);
          if (!cached) {
            const el = this.plotLayerEl.querySelector<HTMLElement>(`[data-label-slot="${item.slotIndex}"]`);
            if (!el) continue;
            cached = { el, x: NaN, y: NaN };
            this.plotLabelCache.set(item.slotIndex, cached);
          }
          if (cached.x !== item.x || cached.y !== item.y) {
            cached.x = item.x;
            cached.y = item.y;
            cached.el.style.transform = `translate3d(${item.x}px, ${item.y}px, 0) translate(-50%, -100%)`;
          }
        }
      }
    }

    const { sceneMode } = this.getUiContext();
    const plot0 = anchors.find((a) => a.slotIndex === 0);
    if (sceneMode === 'mine' && plot0) {
      this.onTutorialPlotAnchor?.(plot0.labelX, plot0.labelY, plot0.visible);
    }
  }

  private applyOreBarFrame(
    layer: HTMLElement,
    selector: string,
    x: number,
    y: number,
    hp: number,
    maxHp: number
  ): void {
    let entry = this.oreBarCache.get(selector);
    if (!entry) {
      const wrap = layer.querySelector<HTMLElement>(selector);
      if (!wrap) return;
      wrap.style.left = '0px';
      wrap.style.top = '0px';
      wrap.style.transformOrigin = '0 0';
      entry = {
        wrap,
        fill: wrap.querySelector<HTMLElement>('[data-ore-fill="true"]'),
        txt: wrap.querySelector<HTMLElement>('[data-ore-text="true"]'),
        x: NaN,
        y: NaN,
        pct: '',
        text: '',
        lastTextAtMs: 0,
      };
      this.oreBarCache.set(selector, entry);
    }

    const rx = Math.round(x * 2) * 0.5;
    const ry = Math.round(y * 2) * 0.5;
    if (rx !== entry.x || ry !== entry.y) {
      entry.x = rx;
      entry.y = ry;
      entry.wrap.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(var(--mam-float-scale, 1)) translate(-50%, -100%)`;
    }

    const pctNum = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const pctStr = pctNum.toFixed(3);
    if (entry.fill && pctStr !== entry.pct) {
      entry.pct = pctStr;
      entry.fill.style.transform = `scaleX(${pctStr})`;
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const textStr = `${fmtShort(Math.ceil(hp))} / ${fmtShort(Math.ceil(maxHp))}`;
    if (entry.txt && textStr !== entry.text && (hp <= 0 || entry.lastTextAtMs === 0 || nowMs - entry.lastTextAtMs >= 140)) {
      entry.lastTextAtMs = nowMs;
      entry.text = textStr;
      entry.txt.textContent = textStr;
    }
  }

  public updateOreBars(bars: OreHpScreen[]): void {
    if (!this.oreBarLayerEl) return;
    const { sceneMode, inspectedSlot, activeModal } = this.getUiContext();
    if (sceneMode !== 'mine') {
      if (this.oreBarLayerEl.dataset.keys?.startsWith('mine:')) {
        this.oreBarLayerEl.innerHTML = '';
        this.oreBarLayerEl.dataset.keys = '';
        this.oreBarCache.clear();
        this.mineOreBarNodes.clear();
      }
      return;
    }
    if (!shouldShowMineOreBars({ sceneMode, inspectedSlot, activeModal, barCount: bars.length })) {
      if (this.oreBarLayerEl.innerHTML !== '') {
        this.oreBarLayerEl.innerHTML = '';
        this.oreBarLayerEl.dataset.keys = '';
        this.oreBarCache.clear();
        this.mineOreBarNodes.clear();
      }
      return;
    }

    const key = `mine:${bars.map((b) => `${b.id}:${b.variantKey}:${b.meteorWeatherId ?? ''}:${b.pitEventKind ?? ''}`).join(',')}`;
    if (this.oreBarLayerEl.dataset.keys !== key) {
      if (!this.oreBarLayerEl.dataset.keys?.startsWith('mine:')) {
        this.oreBarLayerEl.innerHTML = '';
        this.oreBarCache.clear();
        this.mineOreBarNodes.clear();
      }
      this.oreBarLayerEl.dataset.keys = key;

      const activeIds = new Set<number>();
      const scratch = document.createElement('div');
      for (const b of bars) {
        activeIds.add(b.id);
        const barKey = `${b.variantKey}:${b.meteorWeatherId ?? ''}:${b.pitEventKind ?? ''}`;
        const existing = this.mineOreBarNodes.get(b.id);
        if (existing && existing.key === barKey) {
          existing.el.style.display = '';
          continue;
        }
        if (existing) {
          existing.el.remove();
          this.oreBarCache.delete(`[data-ore-bar="${b.id}"]`);
        }
        scratch.innerHTML = buildSingleMineOreBarHtml(b).trim();
        const node = scratch.firstElementChild as HTMLElement | null;
        if (node) {
          this.oreBarLayerEl.appendChild(node);
          this.mineOreBarNodes.set(b.id, { key: barKey, el: node });
        }
      }
      for (const existing of this.mineOreBarNodes.values()) {
        if (!activeIds.has(Number(existing.el.dataset.oreBar))) {
          existing.el.style.display = 'none';
        }
      }
    }

    for (const b of bars) {
      this.applyOreBarFrame(this.oreBarLayerEl, `[data-ore-bar="${b.id}"]`, b.x, b.y, b.hp, b.maxHp);
    }
  }

  public updateTowerOreBars(bars: TowerOreBarScreen[]): void {
    if (!this.oreBarLayerEl) return;
    const { sceneMode, inspectedSlot, activeModal } = this.getUiContext();
    if (
      !shouldShowTowerOreBars({
        sceneMode,
        inspectedSlot,
        activeModal,
        pendingBlessings: Boolean(this.state.towerRun?.pendingBlessings),
        barCount: bars.length,
      })
    ) {
      if (this.oreBarLayerEl.dataset.keys?.startsWith('tower:') || sceneMode === 'tower') {
        if (this.oreBarLayerEl.innerHTML !== '') {
          this.oreBarLayerEl.innerHTML = '';
          this.oreBarLayerEl.dataset.keys = '';
          this.oreBarCache.clear();
        }
      }
      return;
    }

    const key = `tower:${bars.map((b) => `${b.index}:${b.name}`).join(',')}`;
    if (this.oreBarLayerEl.dataset.keys !== key) {
      this.mineOreBarNodes.clear();
      this.oreBarLayerEl.dataset.keys = key;
      this.oreBarLayerEl.innerHTML = buildTowerOreBarsHtml(bars);
      this.oreBarCache.clear();
    }

    const runOres = this.state.towerRun?.waveOres ?? [];
    for (const b of bars) {
      const live = runOres.find((o) => o.index === b.index);
      const hp = live ? live.hp : b.hp;
      const maxHp = live ? live.maxHp : b.maxHp;
      this.applyOreBarFrame(
        this.oreBarLayerEl,
        `[data-tower-ore-bar="${b.index}"]`,
        b.x,
        b.y,
        hp,
        maxHp
      );
    }
  }

  private recycleDmgPopupNode(el: HTMLElement): void {
    el.remove();
    if (this.dmgNodePool.length < 16) {
      this.dmgNodePool.push(el);
    }
  }

  public spawnDamagePopup(
    dmg: number,
    screenX: number,
    screenY: number,
    isClick = false,
    isCrit = false,
    isPerfect = false
  ): void {
    const settings = this.settings.get();
    if (!settings.showDamagePopups) return;
    if (!this.dmgLayerEl || this.getUiContext().inspectedSlot !== null) return;
    const isMobileTouch =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    if (!isClick && !isPerfect) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const minIntervalMs = isMobileTouch
        ? settings.graphicsQuality === 'low'
          ? 120
          : 75
        : settings.graphicsQuality === 'low'
          ? 90
          : 45;
      if (nowMs - this.lastAutoDmgPopupAtMs < minIntervalMs) return;
      this.lastAutoDmgPopupAtMs = nowMs;
    }
    const maxPopups = isMobileTouch
      ? settings.graphicsQuality === 'low'
        ? 8
        : 14
      : settings.graphicsQuality === 'low'
        ? 12
        : 24;
    if (this.dmgLayerEl.childElementCount >= maxPopups) {
      const oldest = this.dmgLayerEl.firstElementChild as HTMLElement | null;
      if (oldest) this.recycleDmgPopupNode(oldest);
    }
    const el = this.dmgNodePool.pop() ?? document.createElement('div');
    const jitterX = (Math.random() - 0.5) * 32;
    const jitterY = (Math.random() - 0.5) * 14;
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.translate = `${Math.round(screenX + jitterX)}px ${Math.round(screenY + jitterY)}px`;
    const dmgText = fmtShort(Math.max(1, Math.round(dmg)));
    const nextKind = isPerfect ? 'perfect' : isCrit ? 'crit' : isClick ? 'click' : 'auto';
    const prevKind = el.dataset?.dmgKind;
    if (isPerfect) {
      el.className =
        'absolute inline-flex flex-col items-center font-black tabular-nums whitespace-nowrap will-change-[transform,opacity] animate-[mamCritFloat_0.98s_cubic-bezier(0.22,1,0.36,1)_forwards] pointer-events-none';
      if (prevKind === 'perfect' && el.lastElementChild) {
        el.lastElementChild.textContent = `-${dmgText}!!`;
      } else {
        el.innerHTML = `<span class="-mb-1 text-[15px] font-black italic tracking-[0.14em] text-[#38bdf8] uppercase mam-dmg-stroke-sm">PERFECT!</span><span class="text-[42px] leading-none font-black italic text-[#a5f3fc] mam-dmg-stroke-lg mam-dmg-perfect-glow">-${dmgText}!!</span>`;
      }
    } else if (isCrit) {
      el.className =
        'absolute inline-flex flex-col items-center font-black tabular-nums whitespace-nowrap will-change-[transform,opacity] animate-[mamCritFloat_0.92s_cubic-bezier(0.22,1,0.36,1)_forwards] pointer-events-none';
      if (prevKind === 'crit' && el.lastElementChild) {
        el.lastElementChild.textContent = `-${dmgText}!`;
      } else {
        el.innerHTML = `<span class="-mb-1 text-[15px] font-black italic tracking-[0.14em] text-[#fb923c] uppercase mam-dmg-stroke-sm">CRIT!</span><span class="text-[38px] leading-none font-black italic text-[#fef08a] mam-dmg-stroke-lg mam-dmg-crit-glow">-${dmgText}!</span>`;
      }
    } else {
      const sizeColor = isClick ? 'text-[32px] text-[#fde047]' : 'text-[28px] text-[#ff7878]';
      el.className = `absolute font-black tabular-nums whitespace-nowrap will-change-[transform,opacity] animate-[mamDmgFloat_0.82s_cubic-bezier(0.22,1,0.36,1)_forwards] mam-dmg-stroke ${sizeColor}`;
      el.textContent = `-${dmgText}`;
    }
    if (el.dataset) {
      el.dataset.dmgKind = nextKind;
      if (el.dataset.pooledListener !== '1') {
        el.dataset.pooledListener = '1';
        el.addEventListener('animationend', () => this.recycleDmgPopupNode(el));
      }
    } else {
      el.addEventListener('animationend', () => this.recycleDmgPopupNode(el), { once: true });
    }
    this.dmgLayerEl.appendChild(el);
  }

  public updateShopAnchors(anchors: ShopStationAnchor[]): void {
    if (!this.shopLayerEl) return;
    const { sceneMode, activeModal } = this.getUiContext();
    if (sceneMode !== 'shop' || activeModal !== 'none') {
      if (this.shopLayerEl.innerHTML !== '') {
        this.shopLayerEl.innerHTML = '';
        this.shopLayerEl.dataset.keys = '';
        this.shopNodeCache.clear();
      }
      return;
    }
    const visible = anchors.filter((a) => a.visible);
    const key = `shop:${visible.map((a) => a.id).join(',')}`;
    if (this.shopLayerEl.dataset.keys !== key) {
      this.shopLayerEl.dataset.keys = key;
      this.shopLayerEl.innerHTML = buildShopAnchorsHtml(visible);
      this.shopNodeCache.clear();
      this.shopLayerEl.querySelectorAll<HTMLElement>('[data-shop-station]').forEach((btn) => {
        const id = btn.dataset.shopStation as ShopStationId;
        btn.style.left = '0px';
        btn.style.top = '0px';
        this.shopNodeCache.set(id, { el: btn, x: NaN, y: NaN });
        btn.addEventListener('click', () => {
          this.onOpenShopStation(id);
        });
      });
    }
    for (const a of visible) {
      const entry = this.shopNodeCache.get(a.id);
      if (!entry) continue;
      const rx = Math.round(a.x);
      const ry = Math.round(a.y);
      if (entry.x !== rx || entry.y !== ry) {
        entry.x = rx;
        entry.y = ry;
        entry.el.style.translate = `${rx}px ${ry}px`;
      }
    }
    this.onTutorialDomArrowSync?.();
  }

  public updateShopChibiBubbles(bubbles: ShopChibiBubbleAnchor[]): void {
    if (!this.shopBubbleLayerEl) return;
    const { sceneMode, activeModal } = this.getUiContext();
    if ((sceneMode !== 'shop' && sceneMode !== 'fusion') || activeModal !== 'none' || bubbles.length === 0) {
      if (this.shopBubbleCache.size > 0 || this.shopBubbleLayerEl.innerHTML !== '') {
        this.shopBubbleLayerEl.innerHTML = '';
        this.shopBubbleLayerEl.dataset.keys = '';
        this.shopBubbleCache.clear();
      }
      return;
    }

    const activeIds = new Set(bubbles.map((b) => b.id));
    for (const [cachedId, cached] of this.shopBubbleCache) {
      if (!activeIds.has(cachedId)) {
        cached.el.remove();
        this.shopBubbleCache.delete(cachedId);
      }
    }

    const vw = typeof window !== 'undefined' ? Math.max(320, window.innerWidth || 1280) : 1280;
    const minX = 96;
    const maxX = Math.max(minX, vw - 96);

    for (const b of bubbles) {
      const renderKey = `${b.id}:${b.speakerName ?? ''}:${b.accentColor ?? ''}:${b.text}`;
      let entry = this.shopBubbleCache.get(b.id);
      if (!entry || entry.key !== renderKey) {
        if (entry) {
          entry.el.innerHTML = buildSingleShopBubbleInnerHtml(b);
          entry.key = renderKey;
        } else {
          const el = document.createElement('div');
          el.className = 'absolute pointer-events-none';
          el.dataset.chibiBubble = b.id;
          el.style.left = '0px';
          el.style.top = '0px';
          el.innerHTML = buildSingleShopBubbleInnerHtml(b);
          this.shopBubbleLayerEl.appendChild(el);
          entry = { el, key: renderKey, x: NaN, y: NaN, opacity: -1 };
          this.shopBubbleCache.set(b.id, entry);
        }
      }

      const rx = Math.max(minX, Math.min(maxX, Math.round(b.x)));
      const ry = Math.max(88, Math.round(b.y));
      if (entry.x !== rx || entry.y !== ry) {
        entry.x = rx;
        entry.y = ry;
        entry.el.style.translate = `${rx}px ${ry}px`;
      }

      const targetOpacity = b.opacity === undefined ? 1 : Math.max(0, Math.min(1, Math.round(b.opacity * 100) / 100));
      if (entry.opacity !== targetOpacity) {
        entry.opacity = targetOpacity;
        entry.el.style.opacity = String(targetOpacity);
      }
    }
  }

  public updateAltarAnchors(_anchors: AltarPedestalAnchor[]): void {
    // Keep the Enchant Altar Zodiac Wheel free of floating name/chance badges
    if (this.shopLayerEl?.dataset.keys?.startsWith('altar:')) {
      this.shopLayerEl.innerHTML = '';
      this.shopLayerEl.dataset.keys = '';
    }
  }

  public updateFusionAnchors(_anchors: FusionIngredientAnchor[]): void {
    // Keep the Chibi Fusion Synchro orbs clean without floating name/count badges
    if (this.shopLayerEl?.dataset.keys?.startsWith('fusion:')) {
      this.shopLayerEl.innerHTML = '';
      this.shopLayerEl.dataset.keys = '';
    }
  }
}
