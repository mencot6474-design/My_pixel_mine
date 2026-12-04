import { audio } from '../audio/AudioManager';
import { assetUrl } from '../game/AssetUrl';
import {
  ASCENSION_COINS_PER_REBIRTH,
  ASCENSION_DMG_PER_REBIRTH_PCT,
  ASCENSION_UPGRADES,
  type AscensionUpgradeId,
  getCommanderAuraBonuses,
} from '../game/AscensionDomain';
import { getChibiById } from '../game/ChibiCatalog';
import { GameState } from '../game/GameState';
import { fmtInt } from '../game/NumberFormat';
import { hudIconHtml, stickerIconHtml } from './HudIcons';
import { chibiPortraitHtml, renderModalShell, TW_TAB_BTN } from './HudShared';
import { omegaBattleIconHtml } from './OmegaBattleIcons';

export type AscensionTab = 'rebirth' | 'commander' | 'synergy';

export function ascensionCoinIconHtml(size = 18): string {
  return stickerIconHtml('ascension_coin', size, 'Ascension Coin');
}

function synergyPrismIconHtml(size = 16): string {
  return stickerIconHtml('synergy_prism', size, 'Synergy Prism');
}

function rebirthArrowIconHtml(size = 18): string {
  return stickerIconHtml('rebirth_cycle', size, 'Rebirth');
}

function getAscUpgradeIconHtml(id: AscensionUpgradeId): string {
  switch (id) {
    case 'commander_slot':
      return omegaBattleIconHtml('bossCrown', 24);
    case 'overkill_splash':
      return omegaBattleIconHtml('breakBolt', 24);
    case 'relic_slot_4':
      return `<img src="${assetUrl('/relics/starwell_crown.webp')}" alt="Relic Slot 4" class="w-6 h-6 object-contain" />`;
    case 'fever_floor':
      return omegaBattleIconHtml('skyDrop', 24);
    case 'auto_upgrade_plot':
      return hudIconHtml('stats', 24, 'Auto Upgrade');
    case 'dual_pit_event':
      return hudIconHtml('gem', 24, 'Dual Event');
    case 'enchant_lock':
      return `<img src="${assetUrl('/enchants/enchant_dice.webp')}" alt="Enchant Protection" class="w-6 h-6 object-contain" />`;
  }
}

function tierBadgeMiniHtml(tier: 'twin' | 'omega' | 'novel' | 'anomaly'): string {
  return `
    <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border-[1.5px] border-[#14111d] bg-white text-[9.5px] font-black uppercase text-[#14111d]">
      <img src="${assetUrl(`/badges/${tier}.svg`)}" alt="${tier}" class="w-3.5 h-3.5 object-contain" />
      <span>${tier}</span>
    </span>
  `;
}

/** Renders the HUD-only Commander Slot badge card in the top-right rail (zero extra arena floor pads). */
export function renderCommanderHudCardHtml(state: GameState): string {
  if (!state.commanderUnlocked) return '';
  const cmdrId = state.commanderChibiId;
  const def = cmdrId ? getChibiById(cmdrId) : null;
  const aura = state.getCommanderAura();
  const dmgPct = Math.round(aura.teamDmgPct * 100);
  const critPct = Math.round(aura.critChanceBonus * 100);
  const artHtml = def
    ? chibiPortraitHtml(def, { draggable: false })
    : omegaBattleIconHtml('bossCrown', 22);
  const title = def ? def.name : 'Empty Commander Slot';
  const sub = def
    ? `+${fmtInt(dmgPct)}% Team DPS • +${critPct}% Crit`
    : 'Assign HUD Leader';

  return `
    <button
      type="button"
      class="relative pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-2xl border-[2.5px] border-[#14111d] bg-[linear-gradient(135deg,#fff8e7_0%,#fef3c7_100%)] text-[#14111d] cursor-pointer transition-transform duration-150 hover:scale-[0.98] active:scale-95 max-w-[252px]"
      data-action="open-ascension-commander"
      title="Commander Slot (HUD Only) — Passive Team Aura without extra floor pads"
    >
      <span class="absolute -top-2 left-2.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border-[1.5px] border-[#14111d] bg-[#fbbf24] text-[8.5px] font-black uppercase tracking-wider leading-none text-[#14111d]">
        ${omegaBattleIconHtml('bossCrown', 10)}
        <span>COMMANDER</span>
      </span>
      <div class="w-9 h-9 rounded-xl border-2 border-[#14111d] bg-[#1e1b4b] flex items-center justify-center overflow-hidden shrink-0 [&_.mam-chibi-portrait]:w-8 [&_.mam-chibi-portrait]:h-8">
        ${artHtml}
      </div>
      <div class="min-w-0 text-left flex-1">
        <div class="text-[11.5px] font-black leading-tight truncate">${title}</div>
        <div class="text-[9.5px] font-extrabold text-[#6d28d9] leading-tight truncate">${sub}</div>
      </div>
    </button>
  `;
}

/** Renders the compact clickable Squad Synergy pill in the top-right HUD. */
export function renderSynergyHudPillHtml(state: GameState): string {
  const syn = state.getSquadSynergy();
  const hasBonus = syn.badges.length > 0;
  return `
    <button
      type="button"
      class="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 border-[#14111d] ${
        hasBonus ? 'bg-[#ede9fe] text-[#4c1d95]' : 'bg-[#fff8e7] text-[#5b526e]'
      } text-[11px] font-black cursor-pointer hover:brightness-105 active:scale-95 transition-[transform,filter]"
      data-action="open-ascension-synergy"
      title="View Squad Composition Synergy &amp; Ascension"
    >
      ${synergyPrismIconHtml(15)}
      <span class="truncate max-w-[138px]">${syn.primaryTitle}</span>
    </button>
  `;
}

export class AscensionModalUi {
  private activeTab: AscensionTab = 'rebirth';

  constructor(
    private readonly state: GameState,
    private readonly pushToast: (msg: string) => void,
    private readonly requestRender: () => void,
    private readonly onSyncPlots?: () => void
  ) {}

  public setTab(tab: AscensionTab): void {
    this.activeTab = tab;
  }

  public renderModal(): string {
    const canAscend = this.state.canPerformAscension();
    const ascBonusPct = Math.round(this.state.ascensionCount * ASCENSION_DMG_PER_REBIRTH_PCT * 100);
    const tabsHtml = `
      <div class="grid grid-cols-3 gap-1.5 shrink-0">
        <button class="${TW_TAB_BTN} h-9 text-[12px] inline-flex items-center justify-center gap-1.5 ${this.activeTab === 'rebirth' ? 'bg-[#fde047] text-[#14111d]' : 'bg-[#fcecc8] text-[#5b526e]'}" data-asc-tab="rebirth">
          ${rebirthArrowIconHtml(16)}
          <span>Rebirth &amp; Shop</span>
        </button>
        <button class="${TW_TAB_BTN} h-9 text-[12px] inline-flex items-center justify-center gap-1.5 ${this.activeTab === 'commander' ? 'bg-[#fde047] text-[#14111d]' : 'bg-[#fcecc8] text-[#5b526e]'}" data-asc-tab="commander">
          ${omegaBattleIconHtml('bossCrown', 16)}
          <span>Commander HUD</span>
        </button>
        <button class="${TW_TAB_BTN} h-9 text-[12px] inline-flex items-center justify-center gap-1.5 ${this.activeTab === 'synergy' ? 'bg-[#fde047] text-[#14111d]' : 'bg-[#fcecc8] text-[#5b526e]'}" data-asc-tab="synergy">
          ${synergyPrismIconHtml(16)}
          <span>Squad Synergy</span>
        </button>
      </div>
    `;

    let contentHtml = '';
    if (this.activeTab === 'rebirth') {
      const upgradesHtml = ASCENSION_UPGRADES.map((u) => {
        const owned = this.state.hasAscensionUpgrade(u.id);
        const canBuy = !owned && this.state.ascensionCoins >= u.costCoins;
        const autoToggleHtml =
          u.id === 'auto_upgrade_plot' && owned
            ? `<button class="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 border-[#14111d] text-[10.5px] font-black cursor-pointer ${
                this.state.autoUpgradePlots ? 'bg-[#4ade80] text-[#14111d]' : 'bg-[#e2e8f0] text-[#475569]'
              }" data-action="asc-toggle-auto-upgrade">
                ${omegaBattleIconHtml('breakBolt', 13)}
                <span>Auto-Upgrade: ${this.state.autoUpgradePlots ? 'ON' : 'OFF'}</span>
              </button>`
            : '';
        return `
          <div class="rounded-xl border-2 border-[#14111d] ${owned ? 'bg-[#fef9c3]' : 'bg-white'} p-2.5 flex flex-col justify-between gap-2">
            <div class="flex items-start gap-2.5">
              <div class="w-11 h-11 rounded-xl border-2 border-[#14111d] flex items-center justify-center shrink-0" style="background:${u.color}2e">
                ${getAscUpgradeIconHtml(u.id)}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1.5">
                  <span class="mam-pill-xs text-[#14111d]" style="background:${u.color}44">${u.tag}</span>
                  <span class="mam-pill-xs inline-flex items-center gap-1 ${owned ? 'bg-[#4ade80] text-[#14111d]' : 'bg-[#14111d] text-[#fde047]'}">
                    ${owned ? `${omegaBattleIconHtml('trophyStar', 11)}<span>UNLOCKED</span>` : `${ascensionCoinIconHtml(11)}<span>${u.costCoins}</span>`}
                  </span>
                </div>
                <div class="text-[13px] font-black text-[#14111d] mt-1 leading-tight">${u.name}</div>
                <div class="text-[11px] font-bold text-[#5b526e] leading-snug mt-0.5">${u.desc}</div>
                ${autoToggleHtml}
              </div>
            </div>
            ${
              owned
                ? ''
                : `<button
                    class="w-full py-1.5 rounded-xl border-2 border-[#14111d] text-[11.5px] font-black inline-flex items-center justify-center gap-1.5 ${
                      canBuy
                        ? 'bg-[#fde047] hover:bg-[#fef08a] text-[#14111d] cursor-pointer active:scale-95'
                        : 'bg-[#e2e8f0] text-[#64748b] cursor-not-allowed'
                    }"
                    data-asc-buy="${u.id}"
                    ${!canBuy ? 'disabled' : ''}
                  >
                    ${ascensionCoinIconHtml(14)}
                    <span>Unlock (${u.costCoins} Ascension Coin)</span>
                  </button>`
            }
          </div>
        `;
      }).join('');

      contentHtml = `
        <div class="grid grid-cols-2 @max-[680px]:grid-cols-1 gap-2.5 shrink-0">
          <div class="rounded-xl border-2 border-[#14111d] bg-[#dcfce7] p-2.5 flex items-start gap-2.5">
            <div class="w-9 h-9 rounded-xl border-2 border-[#14111d] bg-white flex items-center justify-center shrink-0">
              ${omegaBattleIconHtml('invulAegis', 22)}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-black uppercase text-[#166534]">Kept on Rebirth</div>
              <div class="flex flex-wrap gap-1 mt-1">
                ${tierBadgeMiniHtml('twin')}
                ${tierBadgeMiniHtml('omega')}
                ${tierBadgeMiniHtml('novel')}
                ${tierBadgeMiniHtml('anomaly')}
              </div>
              <div class="text-[10.5px] font-bold text-[#14532d] mt-1">+ Stars, Index, Achievements, Endless Tower &amp; Ascension Tree</div>
            </div>
          </div>
          <div class="rounded-xl border-2 border-[#14111d] bg-[#fee2e2] p-2.5 flex items-start gap-2.5">
            <div class="w-9 h-9 rounded-xl border-2 border-[#14111d] bg-white flex items-center justify-center shrink-0">
              ${omegaBattleIconHtml('retreat', 22)}
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-black uppercase text-[#991b1b]">Reset on Rebirth</div>
              <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-black text-[#7f1d1d]">
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 border border-[#14111d]/30">${hudIconHtml('gem', 12, 'Gems')}Gems</span>
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 border border-[#14111d]/30">${hudIconHtml('pickaxe', 12, 'Pickaxe')}Pickaxes</span>
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 border border-[#14111d]/30">${hudIconHtml('chest', 12, 'Chest')}Ores &amp; Relics</span>
              </div>
              <div class="text-[10.5px] font-bold text-[#7f1d1d] mt-1">Worlds (W1), Cash, Research &amp; non-endgame Chibis</div>
            </div>
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap rounded-xl border-2 border-[#14111d] bg-[#fff8e7] px-3 py-2 shrink-0">
          <div class="flex items-center gap-2.5 flex-wrap text-[12px] font-black text-[#14111d]">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border-[1.5px] border-[#14111d] bg-[#ede9fe] text-[#6d28d9]">
              ${omegaBattleIconHtml('squadPower', 15)}
              <span>Rank A${this.state.ascensionCount} (+${fmtInt(ascBonusPct)}% DMG)</span>
            </span>
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border-[1.5px] border-[#14111d] bg-[#fef3c7] text-[#b45309] tabular-nums">
              ${ascensionCoinIconHtml(15)}
              <span>Coins: ${this.state.ascensionCoins}</span>
            </span>
          </div>
          <button
            class="px-4 py-2 rounded-xl border-2 border-[#14111d] text-[12.5px] font-black inline-flex items-center gap-1.5 ${
              canAscend
                ? 'bg-[#fde047] hover:bg-[#fef08a] text-[#14111d] cursor-pointer active:scale-95'
                : 'bg-[#e2e8f0] text-[#64748b] cursor-not-allowed'
            }"
            data-action="asc-perform-rebirth"
            ${!canAscend ? 'disabled' : ''}
          >
            ${rebirthArrowIconHtml(16)}
            <span>${canAscend ? `Rebirth (+${ASCENSION_COINS_PER_REBIRTH} Coin)` : 'Reach World 12 (Singularity) to Rebirth'}</span>
          </button>
        </div>
        <div class="grid grid-cols-2 @max-[680px]:grid-cols-1 gap-2.5 overflow-y-auto mam-no-scrollbar pr-0.5">
          ${upgradesHtml}
        </div>
      `;
    } else if (this.activeTab === 'commander') {
      if (!this.state.commanderUnlocked) {
        contentHtml = `
          <div class="mam-inspector-well rounded-2xl p-6 text-center flex flex-col items-center gap-2.5">
            <div class="w-14 h-14 rounded-2xl border-2 border-[#14111d] bg-[#fef3c7] flex items-center justify-center">
              ${omegaBattleIconHtml('bossCrown', 32)}
            </div>
            <div class="text-[15px] font-black text-[#14111d]">Commander Slot (HUD) Locked</div>
            <div class="text-[12px] font-bold text-[#5b526e] max-w-[460px]">Unlock <b>Commander Slot (HUD)</b> for <b>1 Ascension Coin</b> in Rebirth &amp; Shop. It adds a 6th HUD-only Leader slot without altering the 5 floor pads.</div>
          </div>
        `;
      } else {
        const ownedSpare = Object.entries(this.state.miners)
          .filter(([id, cnt]) => {
            if (cnt <= 0) return false;
            const placed = this.state.plotMiners.filter((p) => p === id).length;
            return cnt > placed && Boolean(getChibiById(id));
          })
          .map(([id]) => getChibiById(id)!)
          .sort((a, b) => b.baseDps - a.baseDps);

        const cardsHtml = ownedSpare
          .map((def) => {
            const active = this.state.commanderChibiId === def.id;
            const aura = getCommanderAuraBonuses(def.id, this.state.chibiStars, true);
            return `
              <button
                class="rounded-xl border-2 border-[#14111d] p-2.5 flex items-center gap-2.5 text-left cursor-pointer ${
                  active ? 'bg-[#fef08a]' : 'bg-white hover:bg-[#fef9c3]'
                }"
                data-asc-commander="${def.id}"
              >
                <div class="w-11 h-11 rounded-xl border-2 border-[#14111d] bg-[#1e1b4b] flex items-center justify-center shrink-0 [&_.mam-chibi-portrait]:w-9 [&_.mam-chibi-portrait]:h-9">
                  ${chibiPortraitHtml(def, { draggable: false })}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-[12.5px] font-black text-[#14111d] truncate">${def.name}</div>
                  <div class="text-[10.5px] font-bold text-[#6d28d9]">+${Math.round(aura.teamDmgPct * 100)}% Team DPS • +${Math.round(aura.oreDropPct * 100)}% Ore</div>
                </div>
                <span class="mam-pill-xs inline-flex items-center gap-1 ${active ? 'bg-[#4ade80] text-[#14111d]' : 'bg-[#14111d] text-white'}">
                  ${active ? omegaBattleIconHtml('trophyStar', 11) : ''}
                  <span>${active ? 'ACTIVE' : 'ASSIGN'}</span>
                </span>
              </button>
            `;
          })
          .join('');

        contentHtml = `
          <div class="flex items-center justify-between gap-2 rounded-xl border-2 border-[#14111d] bg-[#fff8e7] px-3 py-2 shrink-0">
            <span class="inline-flex items-center gap-2 text-[12px] font-bold text-[#475569]">
              ${omegaBattleIconHtml('bossCrown', 18)}
              <span>Uses 1 spare Chibi copy (not currently placed on the 5 pads).</span>
            </span>
            ${
              this.state.commanderChibiId
                ? `<button class="px-3 py-1 rounded-lg border-2 border-[#14111d] bg-[#fecdd3] text-[11px] font-black cursor-pointer" data-asc-commander="">Unequip</button>`
                : ''
            }
          </div>
          <div class="grid grid-cols-2 @max-[680px]:grid-cols-1 gap-2 overflow-y-auto mam-no-scrollbar">
            ${cardsHtml || '<div class="col-span-2 text-center py-6 text-[12px] font-bold text-[#5b526e]">No spare Chibis in bag right now (all owned copies are on plots).</div>'}
          </div>
        `;
      }
    } else {
      const syn = this.state.getSquadSynergy();
      const guideEntries: Array<{ icon: string; title: string; desc: string; bg: string }> = [
        {
          icon: omegaBattleIconHtml('squadPower', 20),
          title: 'Vanguard Trio',
          desc: '3+ Distinct Tiers: +15% Squad DMG',
          bg: '#4ade80',
        },
        {
          icon: hudIconHtml('sparkle', 20, 'Prismatic'),
          title: 'Prismatic Quartet',
          desc: '4+ Distinct Tiers: +28% Squad DMG, +8% Crit',
          bg: '#38bdf8',
        },
        {
          icon: synergyPrismIconHtml(20),
          title: 'Singularity Apex',
          desc: 'Twin + Novel + Omega + Anomaly: +45% DMG, +15% Crit, +25% Crit DMG',
          bg: '#a855f7',
        },
        {
          icon: `<img src="${assetUrl('/badges/twin.svg')}" alt="Twin" class="w-5 h-5 object-contain" />`,
          title: 'Binary Resonance',
          desc: '2+ Twin/Novel: +8% Crit Chance, +15% Fever Charge',
          bg: '#fbbf24',
        },
        {
          icon: omegaBattleIconHtml('clashBlades', 20),
          title: 'Boss Breakers',
          desc: '2+ Omega/Anomaly: +30% Crit DMG, +20% Boss/Tower DMG',
          bg: '#ef4444',
        },
      ];

      const badgesHtml = syn.badges.length > 0
        ? syn.badges
            .map(
              (b) => `
              <div class="rounded-xl border-2 border-[#14111d] bg-white p-3 flex items-center justify-between gap-2.5">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-9 h-9 rounded-xl border-2 border-[#14111d] flex items-center justify-center shrink-0" style="background:${b.color}33">
                    ${synergyPrismIconHtml(20)}
                  </div>
                  <div class="min-w-0">
                    <div class="text-[13px] font-black text-[#14111d]">${b.title}</div>
                    <div class="text-[11px] font-bold text-[#5b526e]">${b.desc}</div>
                  </div>
                </div>
                <span class="mam-pill-xs text-[#14111d] shrink-0" style="background:${b.color}44">ACTIVE</span>
              </div>
            `
            )
            .join('')
        : `<div class="rounded-xl border-2 border-[#14111d] bg-white p-4 flex items-center justify-center gap-2.5 text-[12px] font-bold text-[#5b526e]">
            ${synergyPrismIconHtml(20)}
            <span>Equip 3+ distinct tiers or 2+ Twin/Novel/Omega/Anomaly Chibis on your 5 pads (+ Commander) to activate Squad Synergies.</span>
          </div>`;

      const guideHtml = guideEntries
        .map(
          (g) => `
          <div class="rounded-xl border-2 border-[#14111d] bg-white px-2.5 py-2 flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg border-[1.5px] border-[#14111d] flex items-center justify-center shrink-0" style="background:${g.bg}2e">
              ${g.icon}
            </div>
            <div class="min-w-0">
              <div class="text-[11.5px] font-black text-[#14111d]">${g.title}</div>
              <div class="text-[10.5px] font-bold text-[#5b526e]">${g.desc}</div>
            </div>
          </div>
        `
        )
        .join('');

      contentHtml = `
        <div class="flex flex-col gap-2 overflow-y-auto mam-no-scrollbar">
          ${badgesHtml}
          <div class="rounded-xl border-2 border-[#14111d] bg-[#fcecc8] p-2.5 flex flex-col gap-1.5">
            <div class="text-[11px] font-black uppercase tracking-wider text-[#5b526e]">All Squad Synergies</div>
            <div class="grid grid-cols-2 @max-[680px]:grid-cols-1 gap-1.5">${guideHtml}</div>
          </div>
        </div>
      `;
    }

    return renderModalShell({
      title: 'Ascension Sanctum',
      theme: 'omega-boss',
      iconHtml: ascensionCoinIconHtml(22),
      boxClass: 'w-[780px] h-[min(600px,calc(100%-20px))] max-w-[95%]',
      headerExtraHtml: `<span class="mam-pill inline-flex items-center gap-1.5 bg-[#fde047] text-[#14111d] tabular-nums">${ascensionCoinIconHtml(15)}<span>Ascension Coins: ${this.state.ascensionCoins}</span></span>`,
      bodyHtml: `<div class="flex flex-col gap-2.5 flex-1 min-h-0">${tabsHtml}${contentHtml}</div>`,
    });
  }

  public bindEvents(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>('[data-asc-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.ascTab as AscensionTab | undefined;
        if (!tab) return;
        audio.playSfx('ui-tab');
        this.activeTab = tab;
        this.requestRender();
      });
    });

    root.querySelector('[data-action="asc-perform-rebirth"]')?.addEventListener('click', () => {
      if (this.state.performAscensionRebirth()) {
        audio.playSfx('rare-fanfare', { volume: 0.7 });
        this.pushToast(`★ ASCENSION A${this.state.ascensionCount}! +1 Ascension Coin!`);
        this.onSyncPlots?.();
        this.requestRender();
      } else {
        audio.playSfx('ui-error');
        this.pushToast('Reach World 12 (Singularity) first!');
      }
    });

    root.querySelectorAll<HTMLElement>('[data-asc-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.ascBuy as AscensionUpgradeId | undefined;
        if (!id) return;
        if (this.state.buyAscensionUpgrade(id)) {
          audio.playSfx('upgrade');
          this.pushToast('Ascension perk unlocked!');
          this.onSyncPlots?.();
          this.requestRender();
        } else {
          audio.playSfx('ui-error');
        }
      });
    });

    root.querySelector('[data-action="asc-toggle-auto-upgrade"]')?.addEventListener('click', () => {
      const next = this.state.toggleAutoUpgradePlots();
      audio.playSfx('ui-click');
      this.pushToast(`Auto-Upgrade Plots: ${next ? 'ON' : 'OFF'}`);
      this.requestRender();
    });

    root.querySelectorAll<HTMLElement>('[data-asc-commander]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.ascCommander || null;
        if (this.state.setCommanderChibi(id)) {
          audio.playSfx('place-chibi');
          this.pushToast(id ? `Commander assigned: ${getChibiById(id)?.name ?? id}` : 'Commander unequipped');
          this.onSyncPlots?.();
          this.requestRender();
        } else {
          audio.playSfx('ui-error');
        }
      });
    });
  }
}
