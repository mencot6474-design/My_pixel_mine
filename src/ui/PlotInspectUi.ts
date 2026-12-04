import { audio } from '../audio/AudioManager';
import { cgHappyTime } from '../sdk/crazygames';
import { getAnomalyChibiById, getAnomalyPassiveStarScale } from '../game/AnomalyData';
import { assetUrl } from '../game/AssetUrl';
import { type ChibiDef, getChibiById } from '../game/ChibiCatalog';
import {
  ENCHANTS,
  getEnchantById,
  getMinerRarity,
  getMinerWorldId,
  getMutationById,
  getPickaxeById,
  getWorldById,
  isHighTierMutation,
  MUTATIONS,
  PICKAXES,
  type PickaxeDef,
} from '../game/GameData';
import { getFusionRecipeByResultChibiId, type FusionPassiveStat } from '../game/FusionData';
import { getStarPassiveScale } from '../game/FusionDomain';
import { getOmegaBossByChibiId, getOmegaPassiveStarScale } from '../game/OmegaData';
import { getPremiumShopItemByChibiId } from '../game/PremiumShopData';
import { GameState, getChibiUpgradeCostMult } from '../game/GameState';
import {
  computeBulkUpgradePlan,
  getPlotStatUpgradeCost,
  type UpgradeBuyMode,
} from '../game/UpgradeBulkHelper';
import { fmtInt, fmtMoney, fmtPct, fmtShort } from '../game/NumberFormat';
import { enchantAuraIconHtml, hudIconHtml, pickaxeIconHtml } from './HudIcons';
import {
  bindEnchantHoverInspector,
  formatCountdownTimer,
  InspectTab,
  rarityVars,
  renderMutationBadgeHtml,
  renderRarityBadgeHtml,
  TW_INSPECT_ARROW,
  TW_INSPECT_TAB,
  TW_STAT_BTN,
  TW_STAT_CARD,
  TW_STRIP_CARD,
} from './HudShared';

export function shouldStopAutoMutationRoll(opts: {
  mutationId: string;
  gems: number;
  cost: number;
}): 'high-tier' | 'no-gems' | null {
  if (isHighTierMutation(opts.mutationId)) return 'high-tier';
  if (opts.gems < opts.cost) return 'no-gems';
  return null;
}

/** Orders pickaxes for the single-row Plot Inspector strip: Equipped → Owned (strongest first) → Unlocked World → Locked. */
export function sortInspectPickaxes(
  pickaxes: readonly PickaxeDef[],
  opts: {
    equippedId: string;
    ownedPickaxes: Record<string, number>;
    isWorldUnlocked: (worldId: PickaxeDef['worldId']) => boolean;
  }
): PickaxeDef[] {
  const rankOf = (p: PickaxeDef): number => {
    if (p.id === opts.equippedId) return 0;
    if ((opts.ownedPickaxes[p.id] || 0) > 0) return 1;
    if (opts.isWorldUnlocked(p.worldId)) return 2;
    return 3;
  };
  return [...pickaxes].sort((a, b) => {
    const ra = rankOf(a);
    const rb = rankOf(b);
    if (ra !== rb) return ra - rb;
    if (ra === 1 && a.dmgMult !== b.dmgMult) return b.dmgMult - a.dmgMult;
    return 0;
  });
}

export class PlotInspectUi {
  private inspectTab: InspectTab = 'stats';
  private buyMode: UpgradeBuyMode = '1';
  private autoRollMutSlot: number | null = null;
  private autoRollMutTimer: number | null = null;
  private pendingMutationConfirm: {
    slot: number;
    mutId: string;
    mode: 'obtained' | 'overwrite';
  } | null = null;

  constructor(
    private readonly state: GameState,
    private readonly pushToast: (text: string) => void,
    private readonly onOpenPlotInspector: (slotIndex: number | null) => void,
    private readonly onRequestRender: () => void,
    private readonly renderToastStackHtml: () => string,
    private readonly renderToasts: () => void
  ) {}

  public stopAutoRollMutation(): void {
    if (this.autoRollMutTimer !== null) {
      window.clearInterval(this.autoRollMutTimer);
      this.autoRollMutTimer = null;
    }
    this.autoRollMutSlot = null;
  }

  private startAutoRollMutation(slot: number): void {
    this.stopAutoRollMutation();
    this.autoRollMutSlot = slot;
    this.executeMutationRoll(slot);
    if (this.pendingMutationConfirm) {
      this.stopAutoRollMutation();
      return;
    }
    this.autoRollMutTimer = window.setInterval(() => {
      if (this.autoRollMutSlot !== slot || this.pendingMutationConfirm) {
        this.stopAutoRollMutation();
        return;
      }
      const unit = this.state.getPlotUnit(slot);
      const stats = this.state.getPlotUnitStats(slot);
      if (!unit || !stats) {
        this.stopAutoRollMutation();
        return;
      }
      const stopReason = shouldStopAutoMutationRoll({
        mutationId: unit.mutationId,
        gems: this.state.gems,
        cost: stats.mutationCost,
      });
      if (stopReason === 'high-tier') {
        this.stopAutoRollMutation();
        this.onRequestRender();
        return;
      }
      if (stopReason === 'no-gems') {
        this.stopAutoRollMutation();
        audio.playSfx('ui-error');
        this.pushToast('Auto Roll stopped: Not enough Gems!');
        this.onRequestRender();
        return;
      }
      this.executeMutationRoll(slot);
      if (this.pendingMutationConfirm) {
        this.stopAutoRollMutation();
      }
    }, 260);
  }

  public render(root: HTMLElement, slot: number): void {
    const unit = this.state.getPlotUnit(slot);
    const stats = this.state.getPlotUnitStats(slot);
    const chibi = unit ? getChibiById(unit.chibiId) : null;
    if (!unit || !stats || !chibi) {
      this.stopAutoRollMutation();
      this.pendingMutationConfirm = null;
      this.onOpenPlotInspector(null);
      return;
    }

    if (
      this.pendingMutationConfirm &&
      (this.pendingMutationConfirm.slot !== slot || this.inspectTab !== 'mutation')
    ) {
      this.pendingMutationConfirm = null;
    }

    const rarity = getMinerRarity(chibi.id);
    const mut = getMutationById(unit.mutationId);
    const star = this.state.getChibiStar(chibi.id);
    const eqEnchant = getEnchantById(unit.enchantId);
    const eqPick = unit.pickaxeId ? getPickaxeById(unit.pickaxeId) : null;
    const isTrial = Boolean(unit.isTrial);
    const trialRem = isTrial ? formatCountdownTimer(this.state.getTwinTrialRemainingSec()) : '';
    const occupiedCount = this.state.plotMiners.filter(Boolean).length;
    const arrowDisabledCls = occupiedCount <= 1 ? 'opacity-40 cursor-default pointer-events-none' : '';

    root.innerHTML = `
      <div class="absolute inset-0 z-30 flex flex-col p-3.5 @max-[860px]:p-2.5 gap-3 @max-[860px]:gap-2 bg-[radial-gradient(circle_at_25%_48%,rgba(15,23,42,0.58)_0%,rgba(9,13,26,0.9)_100%)] pointer-events-auto overflow-hidden" data-plot-inspect-root="true">
        <div class="flex items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <button class="h-10 @max-[720px]:h-9 px-4 @max-[720px]:px-3 rounded-2xl border-[2.5px] border-[#14111d] bg-[#fb923c] hover:bg-[#fdba74] text-[#14111d] text-[15px] @max-[720px]:text-[13px] font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-transform duration-150 ease-out hover:scale-[0.97] active:scale-[0.94]" data-inspect-action="exit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
              <span>Exit</span>
            </button>
            <div class="h-10 @max-[720px]:h-9 px-3.5 rounded-2xl border-[2.5px] border-[#14111d] bg-[#fff8e7] text-[#14111d] inline-flex items-center gap-2 shrink-0 @max-[480px]:hidden">
              <span class="w-6 h-6 rounded-lg bg-[#fde047] border-[1.5px] border-[#14111d] inline-flex items-center justify-center shrink-0" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#14111d"><path d="M3 18h18v2H3v-2zm0-2l2-10 5 4 2-6 2 6 5-4 2 10H3z"/></svg>
              </span>
              <span class="text-[15px] @max-[720px]:text-[13px] font-black tracking-tight whitespace-nowrap">Chibi Upgrade</span>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <div class="h-10 @max-[720px]:h-9 flex items-center gap-1.5 px-3 rounded-2xl bg-[#fff8e7] border-[2.5px] border-[#14111d] text-[16px] @max-[720px]:text-[13px] font-black tabular-nums text-[#14111d]" data-inspect-gems="true">${hudIconHtml('gem', 20, 'Gems')} <span>${fmtInt(this.state.gems)}</span></div>
            <div class="h-10 @max-[720px]:h-9 flex items-center px-3 rounded-2xl bg-[#dcfce7] border-[2.5px] border-[#14111d] text-[16px] @max-[720px]:text-[13px] font-black tabular-nums text-[#15803d]" data-inspect-cash="true">${fmtMoney(this.state.cash)}</div>
          </div>
        </div>

        <div class="flex-1 min-h-0 grid grid-cols-[minmax(0,44%)_minmax(0,56%)] @max-[860px]:grid-cols-1 @max-[860px]:grid-rows-[auto_minmax(0,1fr)] gap-3.5 @max-[860px]:gap-2">
          <section class="relative flex flex-col justify-between min-h-0 @max-[860px]:gap-1.5 pt-1">
            <div class="flex flex-col items-center text-center gap-1.5 shrink-0">
              <div class="flex items-center justify-center gap-2 flex-wrap max-w-full">
                <div class="text-[24px] @max-[860px]:text-[19px] font-black leading-[1.1] text-white mam-dmg-stroke truncate max-w-full">${chibi.name}</div>
                ${star > 0 ? `<span class="mam-pill bg-[#fde047] text-[#14111d] border-2 border-[#14111d] tabular-nums">★${star}</span>` : ''}
              </div>
              <div class="flex items-center justify-center gap-1.5 flex-wrap">
                ${renderRarityBadgeHtml(rarity, '!ml-0')}
                ${renderMutationBadgeHtml(mut.id, mut.name)}
                <span class="px-2.5 py-0.5 rounded-full border-2 border-[#14111d] bg-[#1e293b] text-[#7dd3fc] text-[11px] font-black tabular-nums leading-tight">Lv. ${unit.damageLevel}</span>
              </div>
              ${
                isTrial
                  ? `<div class="inline-flex items-center gap-2 rounded-full border-2 border-[#14111d] bg-[#fef9c3] px-3 py-0.5 text-[11px] font-black text-[#78350f]"><span>⚡ TRIAL • Read-Only</span><span class="tabular-nums" data-twin-trial-timer="true">${trialRem}</span></div>`
                  : ''
              }
            </div>

            ${this.renderShowcasePedestalHtml(chibi, eqEnchant, arrowDisabledCls)}

            <div class="rounded-2xl bg-[#fff8e7] border-[3px] border-[#14111d] px-3.5 py-2.5 @max-[860px]:px-3 @max-[860px]:py-2 flex items-center justify-between gap-2.5 shrink-0">
              <div class="flex flex-col gap-0.5 min-w-0">
                <div class="text-[21px] @max-[860px]:text-[17px] font-black tabular-nums text-[#dc2626] leading-[1.1]">${fmtShort(stats.dmg)} dmg</div>
                <div class="text-[12px] font-extrabold tabular-nums text-[#475569]">DMG ×${stats.dmgMult.toFixed(2)} • Crit ${Math.round(stats.critChance * 100)}%</div>
                <div class="text-[13.5px] font-black tabular-nums text-[#15803d]">Worth ${fmtMoney(stats.worth)}</div>
              </div>
              <button class="px-3.5 py-2 rounded-xl border-[2.5px] border-[#14111d] bg-[#f43f5e] hover:bg-[#fb7185] text-white text-[13px] @max-[720px]:text-[12px] font-black cursor-pointer shrink-0 transition-transform duration-150 ease-out hover:scale-[0.97] active:scale-[0.94]" data-inspect-action="pickup">Pick Up from Plot</button>
            </div>
          </section>

          <section class="mam-inspect-panel flex flex-col gap-2.5 @max-[860px]:gap-2 p-3.5 @max-[860px]:p-2.5 rounded-3xl bg-[#fff8e7] border-[3px] border-[#14111d] min-h-0 overflow-hidden">
            ${
              isTrial
                ? `
                  <div class="w-full p-4 rounded-2xl bg-white border-2 border-[#14111d] flex flex-col items-center text-center gap-2 my-auto">
                    <div class="text-[16px] font-black text-[#14111d]">⚡ Twin Trial Unit (Read-Only Showcase)</div>
                    <div class="text-[12.5px] font-extrabold text-[#5b526e] max-w-[380px]">Upgrades, Pickaxes, Mutations, Enchants, and Index registration are locked during the 20-minute free trial.</div>
                    <span class="px-3.5 py-1.5 rounded-xl border-2 border-[#14111d] bg-[#fef08a] text-[14px] font-black tabular-nums text-[#14111d]" data-twin-trial-timer="true">${trialRem}</span>
                  </div>
                `
                : `
                  <div class="grid grid-cols-4 gap-2 @max-[640px]:gap-1 shrink-0">
                    <button class="${TW_INSPECT_TAB} ${this.inspectTab === 'pickaxe' ? 'active' : ''}" data-inspect-tab="pickaxe">${hudIconHtml('pickaxe', 18, 'Pickaxe')}<span>Pickaxe</span></button>
                    <button class="${TW_INSPECT_TAB} ${this.inspectTab === 'stats' ? 'active' : ''}" data-inspect-tab="stats">${hudIconHtml('stats', 18, 'Stats')}<span>Stats</span></button>
                    <button class="${TW_INSPECT_TAB} ${this.inspectTab === 'mutation' ? 'active' : ''}" data-inspect-tab="mutation">${hudIconHtml('mutation', 18, 'Mutation')}<span>Mutation</span></button>
                    <button class="${TW_INSPECT_TAB} ${this.inspectTab === 'enchants' ? 'active' : ''}" data-inspect-tab="enchants">${hudIconHtml('enchant', 18, 'Enchants')}<span>Enchants</span></button>
                  </div>

                  ${this.renderActiveBuffsCardHtml(chibi, star, eqPick, eqEnchant)}

                  <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden mam-no-scrollbar flex flex-col gap-2 pr-0.5">
                    ${this.renderTabContent(unit, stats)}
                  </div>
                `
            }
          </section>
        </div>

        ${this.renderMutationConfirmOverlay(chibi.name, stats.mutationCost)}
        ${this.renderToastStackHtml()}
      </div>
    `;

    this.bindEvents(root, slot);
    this.renderToasts();
  }

  private renderShowcasePedestalHtml(
    chibi: ChibiDef,
    eqEnchant: ReturnType<typeof getEnchantById>,
    arrowDisabledCls: string
  ): string {
    const imgRenderCls = chibi.smoothFilter ? '' : '[image-rendering:pixelated]';
    const auraHtml = eqEnchant
      ? `<div class="mam-inspect-aura-sheet ${eqEnchant.id === 'blazing' ? 'is-blazing' : ''} absolute left-1/2 -bottom-6 @max-[860px]:-bottom-3 -translate-x-1/2 z-[1] w-[320px] h-[320px] @max-[860px]:w-[178px] @max-[860px]:h-[178px] pointer-events-none opacity-95" data-inspect-aura-sheet="${eqEnchant.id}" style="background-image:url('${assetUrl(`/enchants/auras/${eqEnchant.id}.webp`)}')" aria-hidden="true"></div>`
      : '';
    return `
      <div class="relative flex-1 min-h-[150px] @max-[860px]:min-h-[115px] flex items-center justify-between gap-2 px-1">
        <button class="${TW_INSPECT_ARROW} ${arrowDisabledCls}" data-inspect-action="prev" aria-label="Previous Chibi">&lt;</button>
        <div class="relative flex-1 h-full flex flex-col items-center justify-center pointer-events-none select-none">
          <div class="relative flex flex-col items-center justify-end">
            ${auraHtml}
            <img src="${assetUrl(chibi.spriteUrl)}" alt="${chibi.name}" class="relative z-[2] max-h-[210px] @max-[860px]:max-h-[108px] w-auto object-contain ${imgRenderCls}" draggable="false" />
          </div>
        </div>
        <button class="${TW_INSPECT_ARROW} ${arrowDisabledCls}" data-inspect-action="next" aria-label="Next Chibi">&gt;</button>
      </div>
    `;
  }

  private renderActiveBuffsCardHtml(
    chibi: ChibiDef,
    star: number,
    eqPick: PickaxeDef | null,
    eqEnchant: ReturnType<typeof getEnchantById>
  ): string {
    const worldId = getMinerWorldId(chibi.id);
    const resMatch = worldId ? this.state.getActiveWorldResonances().find((r) => r.worldId === worldId) : undefined;
    const resBonusPct = resMatch ? Math.round(resMatch.tier.dmgBonusPct * 100) : 0;
    const resOrePct = resMatch ? Math.round(resMatch.tier.oreDropBonusPct * 100) : 0;
    const resSellPct = resMatch ? Math.round(resMatch.tier.sellBonusPct * 100) : 0;
    const worldName = worldId ? getWorldById(worldId).name : null;

    const fusionDef = getFusionRecipeByResultChibiId(chibi.id);
    const premiumDef = getPremiumShopItemByChibiId(chibi.id);
    const omegaDef = getOmegaBossByChibiId(chibi.id);
    const anomalyDef = getAnomalyChibiById(chibi.id);

    const pills: string[] = [];

    if (fusionDef) {
      const statLabelMap: Record<FusionPassiveStat, string> = {
        teamDmgPct: 'Team DMG',
        oreSellPct: 'Ore Sell',
        oreDropPct: 'Ore Drop',
      };
      const scaledVal = Math.round(fusionDef.passive.value * getStarPassiveScale(star) * 100);
      pills.push(
        `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[#cffafe] text-[11.5px] font-black tabular-nums text-[#14111d] leading-snug break-words">★ Passive${star > 0 ? ` (+${star * 20}%)` : ''}: +${scaledVal}% ${statLabelMap[fusionDef.passive.stat]}</div>`
      );
    }

    if (premiumDef) {
      const twinScale = getStarPassiveScale(star);
      const twinChips = [
        premiumDef.teamDmgPct > 0 ? `+${Math.round(premiumDef.teamDmgPct * twinScale * 100)}% Team DMG` : null,
        premiumDef.oreDropPct > 0 ? `+${Math.round(premiumDef.oreDropPct * twinScale * 100)}% Ore Drop` : null,
        premiumDef.oreSellPct > 0 ? `+${Math.round(premiumDef.oreSellPct * twinScale * 100)}% Ore Sell` : null,
      ].filter((x): x is string => Boolean(x));
      if (twinChips.length > 0) {
        pills.push(
          `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[linear-gradient(135deg,#e0f2fe_0%,#fef9c3_52%,#ffe4e6_100%)] text-[11.5px] font-black tabular-nums text-[#14111d] leading-snug break-words">✦ Dual Passive${star > 0 ? ` (+${star * 20}%)` : ''}: ${twinChips.join(' | ')}</div>`
        );
      }
    }

    if (omegaDef) {
      const omegaScale = getOmegaPassiveStarScale(star);
      const omegaParts = [
        `+${Math.round(omegaDef.teamDmgPct * omegaScale * 100)}% Team DMG`,
        `+${Math.round(omegaDef.oreDropPct * omegaScale * 100)}% Drop Ore`,
        `+${Math.round(omegaDef.oreSellPct * omegaScale * 100)}% Sell Ore`,
      ];
      pills.push(
        `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[linear-gradient(135deg,#ffe4e6_0%,#fef9c3_52%,#e2e8f0_100%)] text-[11.5px] font-black tabular-nums text-[#14111d] leading-snug break-words">Ω Triple Omega Passive${star > 1 ? ` (+${(star - 1) * 20}%)` : ''}: ${omegaParts.join(' | ')}</div>`
      );
    }

    if (anomalyDef) {
      const anomalyScale = getAnomalyPassiveStarScale(star);
      const anomalyParts = [
        `+${Math.round(anomalyDef.passiveTeamDmgPct * anomalyScale * 100)}% Team DMG`,
        `+${Math.round(anomalyDef.passiveOreDropPct * anomalyScale * 100)}% Drop Ore`,
        `+${Math.round(anomalyDef.passiveOreSellPct * anomalyScale * 100)}% Sell Ore`,
      ];
      pills.push(
        `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[linear-gradient(135deg,#cffafe_0%,#f3e8ff_52%,#ffe4e6_100%)] text-[11.5px] font-black tabular-nums text-[#14111d] leading-snug break-words">✧ Anomaly Passive${star > 1 ? ` (+${(star - 1) * 20}%)` : ''}: ${anomalyParts.join(' | ')}</div>`
      );
    }

    if (resBonusPct > 0 && worldName) {
      pills.push(
        `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[#ede9fe] text-[11.5px] font-black tabular-nums text-[#5b21b6] leading-snug break-words">✦ ${worldName} Synergy: +${resBonusPct}% DMG${resOrePct > 0 ? ` • +${resOrePct}% Ore` : ''}${resSellPct > 0 ? ` • +${resSellPct}% Sell` : ''}</div>`
      );
    }

    if (eqPick) {
      const sellPart = eqPick.sellBonusPct ? ` • +${Math.round(eqPick.sellBonusPct * 100)}% Ore Sell` : '';
      pills.push(
        `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[#ecfdf5] text-[11.5px] font-black tabular-nums text-[#065f46] leading-snug break-words">⛏ ${eqPick.name}: ${fmtShort(eqPick.dmgMult)}× DMG${sellPart}</div>`
      );
    }

    if (eqEnchant) {
      pills.push(
        `<div class="px-2.5 py-1 rounded-xl border-2 border-[#14111d] bg-[#fef3c7] text-[11.5px] font-black tabular-nums text-[#14111d] leading-snug break-words">✦ ${eqEnchant.name}: ${eqEnchant.dmgMult}× DMG • +${Math.round(eqEnchant.oreDropPct * 100)}% Ore • +${Math.round(eqEnchant.sellValuePct * 100)}% Sell</div>`
      );
    }

    return `
      <div class="rounded-2xl bg-white border-2 border-[#14111d] p-2.5 @max-[860px]:p-2 flex flex-col gap-1.5 shrink-0" data-active-buffs-card="true">
        <div class="text-[11px] font-black uppercase tracking-[0.08em] text-[#475569] leading-none">Active Buffs &amp; Passives</div>
        ${
          pills.length > 0
            ? `<div class="flex flex-col gap-1">${pills.join('')}</div>`
            : `<div class="text-[11.5px] font-bold text-[#64748b]">No active equipment or passive buffs on this unit yet.</div>`
        }
      </div>
    `;
  }

  private renderTabContent(
    unit: NonNullable<ReturnType<GameState['getPlotUnit']>>,
    stats: NonNullable<ReturnType<GameState['getPlotUnitStats']>>
  ): string {
    if (this.inspectTab === 'stats') {
      const dmgMax = unit.damageLevel >= 100;
      const spdMax = unit.speedLevel >= 17;
      const minMax = unit.miningSpeedLevel >= 16;
      const costMult = getChibiUpgradeCostMult(
        unit.chibiId,
        this.state.unlockedWorlds,
        this.state.discovered
      );
      const dmgPlan = computeBulkUpgradePlan({
        currentLevel: unit.damageLevel,
        maxLevel: 100,
        currency: this.state.cash,
        mode: this.buyMode,
        costAtLevel: (l) => getPlotStatUpgradeCost('dmg', l, costMult),
      });
      const spdPlan = computeBulkUpgradePlan({
        currentLevel: unit.speedLevel,
        maxLevel: 17,
        currency: this.state.cash,
        mode: this.buyMode,
        costAtLevel: (l) => getPlotStatUpgradeCost('speed', l, costMult),
      });
      const minPlan = computeBulkUpgradePlan({
        currentLevel: unit.miningSpeedLevel,
        maxLevel: 16,
        currency: this.state.cash,
        mode: this.buyMode,
        costAtLevel: (l) => getPlotStatUpgradeCost('mining', l, costMult),
      });
      const fmtPlanBtn = (maxed: boolean, plan: { levels: number; totalCost: number }): string => {
        if (maxed) return 'Max';
        if (plan.levels > 1) return `+${plan.levels} • ${fmtMoney(plan.totalCost)}`;
        return fmtMoney(plan.totalCost);
      };
      const buyModes: { id: UpgradeBuyMode; label: string }[] = [
        { id: '1', label: '×1' },
        { id: '10', label: '×10' },
        { id: 'max', label: 'MAX' },
      ];
      return `
        <div class="w-full flex items-center justify-between gap-2 px-0.5 shrink-0">
          <span class="text-[11px] font-black uppercase tracking-[0.08em] text-[#475569]">Upgrade Amount</span>
          <div class="inline-flex items-center gap-1 p-0.5 rounded-xl border-2 border-[#14111d] bg-[#fcecc8]">
            ${buyModes
              .map(
                (m) => `
              <button class="px-2.5 py-0.5 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                this.buyMode === m.id
                  ? 'bg-[#38bdf8] text-[#14111d] border-[1.5px] border-[#14111d]'
                  : 'text-[#475569] hover:bg-white hover:text-[#14111d]'
              }" data-buy-mode="${m.id}">${m.label}</button>
            `
              )
              .join('')}
          </div>
        </div>
        <div class="w-full flex flex-col gap-2">
          <div class="${TW_STAT_CARD}">
            <div class="flex flex-col gap-0.5 min-w-0">
              <div class="text-[13.5px] font-black tabular-nums text-[#14111d]">Damage Lv. ${unit.damageLevel} / 100</div>
              <div class="text-[15px] font-black tabular-nums">
                <span class="text-[#dc2626]">${fmtShort(stats.dmg)}</span> &gt; <span class="text-[#15803d]">${fmtShort(stats.nextDmg)}</span>
              </div>
            </div>
            <button class="${TW_STAT_BTN} tabular-nums ${dmgMax ? 'maxed' : ''}" data-inspect-action="up-dmg">
              ${fmtPlanBtn(dmgMax, dmgPlan)}
            </button>
          </div>
          <div class="${TW_STAT_CARD}">
            <div class="flex flex-col gap-0.5 min-w-0">
              <div class="text-[13.5px] font-black tabular-nums text-[#14111d]">DMG Mult Lv. ${unit.speedLevel} / 17</div>
              <div class="text-[15px] font-black tabular-nums">
                <span class="text-[#dc2626]">×${stats.dmgMult.toFixed(2)}</span>${spdMax ? '' : ` &gt; <span class="text-[#15803d]">×${stats.nextDmgMult.toFixed(2)}</span>`}
              </div>
            </div>
            <button class="${TW_STAT_BTN} tabular-nums ${spdMax ? 'maxed' : ''}" data-inspect-action="up-spd">
              ${fmtPlanBtn(spdMax, spdPlan)}
            </button>
          </div>
          <div class="${TW_STAT_CARD}">
            <div class="flex flex-col gap-0.5 min-w-0">
              <div class="text-[13.5px] font-black tabular-nums text-[#14111d]">Crit Chance Lv. ${unit.miningSpeedLevel} / 16</div>
              <div class="text-[15px] font-black tabular-nums">
                <span class="text-[#dc2626]">${Math.round(stats.critChance * 100)}%</span>${minMax ? '' : ` &gt; <span class="text-[#15803d]">${Math.round(stats.nextCritChance * 100)}%</span>`}
              </div>
            </div>
            <button class="${TW_STAT_BTN} tabular-nums ${minMax ? 'maxed' : ''}" data-inspect-action="up-mine">
              ${fmtPlanBtn(minMax, minPlan)}
            </button>
          </div>
        </div>
      `;
    }

    const equippedCheckHtml =
      '<span class="absolute -top-1.5 -right-1.5 z-[5] w-[19px] h-[19px] rounded-full bg-[#2ee59d] border-2 border-[#14111d] flex items-center justify-center pointer-events-none" aria-label="Equipped"><svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.2 6.3L4.8 8.9L9.8 3.3" stroke="#14111d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';

    if (this.inspectTab === 'pickaxe') {
      const sorted = sortInspectPickaxes(PICKAXES, {
        equippedId: unit.pickaxeId,
        ownedPickaxes: this.state.ownedPickaxes,
        isWorldUnlocked: (wId) => this.state.isWorldUnlocked(wId),
      });
      const cardsHtml = sorted
        .map((p) => {
          const owned = this.state.ownedPickaxes[p.id] || 0;
          const eq = unit.pickaxeId === p.id;
          const available = eq || owned > 0;
          const sellTag = p.sellBonusPct ? ` • +${Math.round(p.sellBonusPct * 100)}% Sell` : '';
          const hint = eq
            ? `${p.name} (${p.dmgMult}x DMG${sellTag}) — Click to Unequip (returns to bag)`
            : owned > 0
              ? `${p.name} (${p.dmgMult}x DMG${sellTag}) — Click to Equip (1 per Chibi)`
              : `${p.name} (${p.dmgMult}x DMG${sellTag}) — Locked, buy in Pickaxe Shop`;
          return `
          <div class="${TW_STRIP_CARD} w-full min-w-0 h-[102px] ${eq ? 'equipped' : ''} ${available ? '' : 'locked'}" style="${rarityVars(p.rarity)}" data-pickaxe-id="${p.id}" title="${hint}">
            ${eq ? equippedCheckHtml : ''}
            <div class="mam-card-name !text-[11px] !leading-tight whitespace-nowrap overflow-hidden text-ellipsis">${p.name}</div>
            <div class="flex-1 min-h-0 flex items-center justify-center pointer-events-none">${available ? pickaxeIconHtml(p.id, 42, p.name) : hudIconHtml('lock', 30, 'Locked')}</div>
            <div class="mam-card-bottom w-full flex flex-row items-center justify-between gap-1 px-0.5">
              <span class="mam-card-qty tabular-nums ${eq ? '!text-[#15803d]' : ''}">${eq ? 'Equipped ✓' : available ? `${fmtShort(p.dmgMult)}×` : 'Locked'}</span>
              ${!eq && owned > 0 ? `<span class="px-1.5 py-[1px] rounded-md bg-[#14111d] text-white text-[10px] font-black tabular-nums leading-tight">×${owned}</span>` : ''}
            </div>
          </div>
        `;
        })
        .join('');
      return `
        <div class="w-full flex items-center justify-between px-0.5 shrink-0">
          <span class="text-[11px] font-black uppercase tracking-[0.08em] text-[#475569]">Pickaxe Grid</span>
          <span class="text-[11px] font-bold text-[#64748b]">Click to equip / unequip</span>
        </div>
        <div class="w-full grid grid-cols-4 @max-[560px]:grid-cols-2 gap-2 pt-0.5" data-pickaxe-grid="true">
          ${cardsHtml}
        </div>
      `;
    }

    if (this.inspectTab === 'mutation') {
      const curMut = getMutationById(unit.mutationId);
      const mutCards = MUTATIONS.filter((m) => m.chancePct > 0)
        .map(
          (m) => `
          <div class="${TW_STRIP_CARD} w-full min-w-0 h-[86px] ${m.rarity === 'rainbow' ? 'rarity-rainbow' : `mam-mut-card-${m.id}`} ${unit.mutationId === m.id ? 'equipped' : ''}" style="${rarityVars(m.rarity)}">
            ${unit.mutationId === m.id ? equippedCheckHtml : ''}
            ${renderMutationBadgeHtml(m.id, m.name, '!normal-case !tracking-tight !px-1.5 !py-[1.5px] !text-[10px] max-w-full')}
            <div class="tabular-nums text-[#dc2626] text-[14px] font-black">${m.mult}X</div>
            <div class="mam-card-qty tabular-nums">${fmtPct(m.chancePct)}</div>
          </div>
        `
        )
        .join('');

      const isAutoRolling = this.autoRollMutSlot !== null;
      return `
        <div class="w-full px-3 py-2.5 rounded-2xl bg-white border-2 border-[#14111d] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            ${renderMutationBadgeHtml(curMut.id, curMut.name, '!px-2.5 !py-[2px] !text-[11px] min-w-0')}
            <div class="tabular-nums inline-flex items-center gap-1 text-[13px] font-black text-[#db2777] shrink-0">${hudIconHtml('gem', 15, 'Gems')} ${fmtInt(stats.mutationCost)}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button class="mam-sheen-hover relative overflow-hidden h-9 px-4 rounded-xl border-2 border-[#14111d] bg-[#fb923c] hover:bg-[#fdba74] text-[#14111d] text-[13px] font-black cursor-pointer transition-transform duration-150 hover:scale-[0.96] active:scale-[0.93]" data-inspect-action="roll-mut">Roll</button>
            <button class="h-9 px-3.5 rounded-xl border-2 border-[#14111d] text-[12px] font-black cursor-pointer transition-colors ${
              isAutoRolling
                ? 'bg-[#f43f5e] text-white'
                : 'bg-[#bae6fd] text-[#14111d] hover:bg-[#7dd3fc]'
            }" data-inspect-action="toggle-auto-mut" title="Auto-stops on Frozen+ or when out of Gems">${isAutoRolling ? 'Stop' : 'Auto'}</button>
          </div>
        </div>
        <div class="w-full grid grid-cols-4 @max-[560px]:grid-cols-2 gap-2 pt-0.5" data-mutation-grid="true">
          ${mutCards}
        </div>
      `;
    }

    const enchantCardsHtml = ENCHANTS.map((e) => {
      const totalOwned = this.state.ownedEnchants[e.id] || 0;
      const spare = this.state.getAvailableEnchantCount(e.id);
      const eq = unit.enchantId === e.id;
      const available = eq || spare > 0;
      const orePct = Math.round(e.oreDropPct * 100);
      const sellPct = Math.round(e.sellValuePct * 100);
      const spdPct = Math.round(e.miningSpeedPct * 100);
      const statusHint = eq
        ? 'Click to Unequip'
        : spare > 0
          ? 'Click to Equip (1 per Chibi)'
          : totalOwned > 0
            ? 'In Use on another Chibi'
            : 'Locked — Roll in Enhance Altar';
      return `
        <div class="${TW_STRIP_CARD} w-full min-w-0 h-[94px] ${e.rarity === 'rainbow' ? 'rarity-rainbow' : ''} ${eq ? 'equipped' : ''} ${available ? '' : 'locked'}" style="${rarityVars(e.rarity)}" data-enchant-id="${e.id}" tabindex="0" title="${e.name} • ${e.dmgMult}x DMG • +${orePct}% Ore Drop • +${sellPct}% Sell • +${spdPct}% Spd • ${statusHint}">
          ${eq ? equippedCheckHtml : ''}
          <div class="mam-card-name !text-[11px] !leading-tight whitespace-nowrap overflow-hidden text-ellipsis">${e.name}</div>
          <div class="flex-1 min-h-0 flex items-center justify-center pointer-events-none">${enchantAuraIconHtml(e.id, e.color, 38, e.name)}</div>
          <div class="mam-card-bottom">
            <span class="mam-card-qty tabular-nums ${eq ? '!text-[#15803d]' : ''}">${eq ? 'Equipped' : spare > 0 ? `x${spare}` : totalOwned > 0 ? 'In Use' : 'Locked'}</span>
          </div>
        </div>
      `;
    }).join('');
    return `
      <div class="w-full flex items-center justify-between px-0.5 shrink-0">
        <span class="text-[11px] font-black uppercase tracking-[0.08em] text-[#475569]">Enchant Grid</span>
        <span class="text-[11px] font-bold text-[#64748b]">Roll in Enhance Altar</span>
      </div>
      <div class="w-full grid grid-cols-5 @max-[640px]:grid-cols-2 gap-2 pt-0.5" data-enchant-grid="true">
        ${enchantCardsHtml}
      </div>
    `;
  }

  private renderMutationConfirmOverlay(chibiName: string, mutationCost: number): string {
    if (!this.pendingMutationConfirm) return '';
    const mut = getMutationById(this.pendingMutationConfirm.mutId);
    const isObtained = this.pendingMutationConfirm.mode === 'obtained';
    const title = isObtained ? 'Rare Mutation Obtained!' : 'High Mutation Equipped!';
    const desc = isObtained
      ? `${chibiName} rolled <span class="font-black text-[#14111d] underline decoration-2">${mut.name} (${mut.mult}X)</span>! Rolling again will replace it. Keep or continue rolling?`
      : `${chibiName} already has <span class="font-black text-[#14111d] underline decoration-2">${mut.name} (${mut.mult}X)</span>! Rolling again will overwrite it. Continue rolling or stop?`;

    return `
      <div class="absolute inset-0 z-30 flex items-center justify-center bg-[#14111d]/60 p-4 pointer-events-auto" data-mut-confirm-backdrop="true" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="w-[min(420px,100%)] rounded-2xl border-[3.5px] border-[#14111d] bg-[#fff8e7] p-5 flex flex-col items-center gap-3.5 text-center" data-mut-confirm-dialog="true">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fde047] border-2 border-[#14111d] text-[#14111d] text-[12px] font-black tracking-wide uppercase">
            <span>&#9888;&#65039;</span> ${title}
          </div>
          <div class="w-full py-3 px-4 rounded-xl bg-white border-[2.5px] border-[#14111d] flex flex-col items-center gap-1.5">
            ${renderMutationBadgeHtml(mut.id, mut.name, '!px-3.5 !py-1 !text-[14px]')}
            <div class="text-[15px] font-black text-[#dc2626]">${mut.mult}X Damage &bull; ${fmtPct(mut.chancePct)}</div>
          </div>
          <p class="text-[14px] leading-snug font-bold text-[#334155] m-0">${desc}</p>
          <div class="w-full grid grid-cols-2 gap-2.5 mt-1">
            <button class="h-11 rounded-xl border-[2.5px] border-[#14111d] bg-[#4ade80] hover:bg-[#86efac] text-[#14111d] text-[15px] font-black cursor-pointer transition-transform duration-120 hover:scale-[0.97] active:scale-[0.94]" data-inspect-action="mut-stop">Stop (Keep)</button>
            <button class="h-11 rounded-xl border-[2.5px] border-[#14111d] bg-[#fb923c] hover:bg-[#fdba74] text-[#14111d] text-[14px] font-black cursor-pointer inline-flex items-center justify-center gap-1.5 transition-transform duration-120 hover:scale-[0.97] active:scale-[0.94]" data-inspect-action="mut-continue">
              <span>Continue</span>
              <span class="inline-flex items-center gap-0.5 text-[#9d174d]">${hudIconHtml('gem', 16, 'Gems')} ${fmtInt(mutationCost)}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private executeMutationRoll(slot: number): void {
    const res = this.state.rollPlotMutation(slot);
    if (!res) {
      audio.playSfx('ui-error');
      this.pendingMutationConfirm = null;
      this.pushToast('Not enough Gems!');
      this.onRequestRender();
      return;
    }
    this.pushToast(`Rolled ${res}!`);
    const updated = this.state.getPlotUnit(slot);
    if (updated && isHighTierMutation(updated.mutationId)) {
      audio.playMutationRoll(true);
      cgHappyTime();
      this.pendingMutationConfirm = {
        slot,
        mutId: updated.mutationId,
        mode: 'obtained',
      };
    } else {
      audio.playMutationRoll(false);
      this.pendingMutationConfirm = null;
    }
    this.onRequestRender();
  }

  private bindEvents(root: HTMLElement, slot: number): void {
    root.querySelectorAll('[data-inspect-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSfx('ui-tab');
        this.stopAutoRollMutation();
        this.pendingMutationConfirm = null;
        this.inspectTab = (btn as HTMLElement).dataset.inspectTab as InspectTab;
        this.onRequestRender();
      });
    });

    root.querySelector('[data-mut-confirm-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.stopAutoRollMutation();
        this.pendingMutationConfirm = null;
        this.onRequestRender();
      }
    });

    root.querySelectorAll('[data-inspect-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = (btn as HTMLElement).dataset.inspectAction;
        if (act === 'exit') {
          audio.playSfx('ui-close');
          this.stopAutoRollMutation();
          this.pendingMutationConfirm = null;
          this.onOpenPlotInspector(null);
        } else if (act === 'pickup') {
          audio.playSfx('place-chibi');
          this.stopAutoRollMutation();
          this.pendingMutationConfirm = null;
          this.state.removeMinerFromPlot(slot);
          this.onOpenPlotInspector(null);
        } else if (act === 'prev' || act === 'next') {
          const occupied = this.state.plotMiners
            .map((id, idx) => (id ? idx : -1))
            .filter((idx) => idx >= 0);
          if (occupied.length <= 1) return;
          audio.playSfx('ui-tab');
          this.stopAutoRollMutation();
          this.pendingMutationConfirm = null;
          const pos = occupied.indexOf(slot);
          const nextIdx =
            act === 'next'
              ? occupied[(pos + 1) % occupied.length]
              : occupied[(pos - 1 + occupied.length) % occupied.length];
          this.onOpenPlotInspector(nextIdx);
        } else if (act === 'up-dmg' || act === 'up-spd' || act === 'up-mine') {
          const maxSteps = this.buyMode === '1' ? 1 : this.buyMode === '10' ? 10 : 100;
          let bought = 0;
          for (let i = 0; i < maxSteps; i++) {
            const ok =
              act === 'up-dmg'
                ? this.state.upgradePlotDamage(slot)
                : act === 'up-spd'
                  ? this.state.upgradePlotSpeed(slot)
                  : this.state.upgradePlotMiningSpeed(slot);
            if (!ok) break;
            bought += 1;
          }
          if (bought === 0) {
            audio.playSfx('ui-error');
            this.pushToast('Not enough Cash!');
          } else {
            audio.playSfx('upgrade');
            this.onRequestRender();
          }
        } else if (act === 'roll-mut') {
          const unit = this.state.getPlotUnit(slot);
          const stats = this.state.getPlotUnitStats(slot);
          if (!unit || !stats) return;
          if (this.state.gems < stats.mutationCost) {
            audio.playSfx('ui-error');
            this.pushToast('Not enough Gems!');
            return;
          }
          if (isHighTierMutation(unit.mutationId)) {
            audio.playSfx('ui-tab');
            this.pendingMutationConfirm = {
              slot,
              mutId: unit.mutationId,
              mode: 'overwrite',
            };
            this.onRequestRender();
            return;
          }
          this.executeMutationRoll(slot);
        } else if (act === 'toggle-auto-mut') {
          if (this.autoRollMutSlot !== null) {
            this.stopAutoRollMutation();
            audio.playSfx('ui-close');
            this.onRequestRender();
            return;
          }
          const unit = this.state.getPlotUnit(slot);
          const stats = this.state.getPlotUnitStats(slot);
          if (!unit || !stats) return;
          if (this.state.gems < stats.mutationCost) {
            audio.playSfx('ui-error');
            this.pushToast('Not enough Gems!');
            return;
          }
          if (isHighTierMutation(unit.mutationId)) {
            audio.playSfx('ui-tab');
            this.pendingMutationConfirm = {
              slot,
              mutId: unit.mutationId,
              mode: 'overwrite',
            };
            this.onRequestRender();
            return;
          }
          this.startAutoRollMutation(slot);
        } else if (act === 'mut-stop') {
          this.stopAutoRollMutation();
          audio.playSfx('ui-close');
          this.pendingMutationConfirm = null;
          this.onRequestRender();
        } else if (act === 'mut-continue') {
          this.executeMutationRoll(slot);
        }
      });
    });

    root.querySelectorAll<HTMLElement>('[data-buy-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.buyMode as UpgradeBuyMode | undefined;
        if (mode && mode !== this.buyMode) {
          this.buyMode = mode;
          audio.playSfx('ui-tab');
          this.onRequestRender();
        }
      });
    });

    root.querySelectorAll('[data-pickaxe-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.pickaxeId;
        if (!id) return;
        const res = this.state.buyOrEquipPickaxe(slot, id);
        if (res === 'locked') {
          audio.playSfx('ui-error');
          this.pushToast('Locked! Buy Pickaxes in Pickaxe Shop');
        } else {
          audio.playSfx('equip-pick');
          this.onRequestRender();
        }
      });
    });

    root.querySelectorAll('[data-enchant-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.enchantId;
        if (!id) return;
        if (!this.state.togglePlotEnchant(slot, id)) {
          audio.playSfx('ui-error');
          this.pushToast('Locked! Roll Enchants in Enhance Altar');
        } else {
          audio.playEnchantEquip();
          this.onRequestRender();
        }
      });
    });

    bindEnchantHoverInspector({
      root,
      cardSelector: '[data-enchant-id]',
      getEnchantId: (el) => el.dataset.enchantId,
      getCardProps: (enchantId) => {
        const unit = this.state.getPlotUnit(slot);
        return {
          owned: this.state.ownedEnchants[enchantId] || 0,
          spare: this.state.getAvailableEnchantCount(enchantId),
          equipped: unit?.enchantId === enchantId,
        };
      },
    });
  }

  public updateLiveValues(root: HTMLElement): void {
    const gemsEl = root.querySelector('[data-inspect-gems="true"] span');
    if (gemsEl) gemsEl.textContent = fmtInt(this.state.gems);
    const cashEl = root.querySelector('[data-inspect-cash="true"]');
    if (cashEl) cashEl.textContent = fmtMoney(this.state.cash);
  }
}
