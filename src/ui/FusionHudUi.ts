import { audio } from '../audio/AudioManager';
import { assetUrl } from '../game/AssetUrl';
import { FUSION_RECIPES, FusionRecipeDef, getFusionRecipeById } from '../game/FusionData';
import { getOreById } from '../game/GameData';
import { GameState } from '../game/GameState';
import { fmtInt, fmtShort } from '../game/NumberFormat';
import { getChibiById } from '../game/ChibiCatalog';
import { SceneMode } from '../game/StageContract';
import { enchantDiceIconHtml, hudIconHtml } from './HudIcons';
import { chibiPortraitHtml, renderModalShell, renderRarityBadgeHtml, TW_TOP_CENTER } from './HudShared';

const FUSION_GATE_ICON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
  <circle cx="9" cy="12" r="5.5" stroke="#0284c7" stroke-width="2.2"/>
  <circle cx="15" cy="12" r="5.5" stroke="#9333ea" stroke-width="2.2"/>
  <path d="M12 7.2L13.3 12L12 16.8L10.7 12L12 7.2Z" fill="#ff4d2e" stroke="#14111d" stroke-width="1.1"/>
</svg>`;

export class FusionHudUi {
  private selectedRecipeId: string = FUSION_RECIPES[0]?.id ?? 'fusion-glitch-cheshire';
  private fusing = false;
  private revealedRecipe: FusionRecipeDef | null = null;
  private sfxTimers: number[] = [];

  constructor(
    private readonly state: GameState,
    private readonly pushToast: (text: string) => void,
    private readonly onRequestRender: () => void,
    private readonly onSetSceneMode: (mode: SceneMode) => void,
    private readonly onCloseModal: () => void,
    private readonly onSyncFusion3D?: (
      recipe: FusionRecipeDef,
      readyFlags: readonly boolean[],
      oreReadyFlags?: readonly boolean[],
      canFuse?: boolean,
      ingredientLabels?: readonly { label: string; countText: string }[]
    ) => void,
    private readonly onTriggerFusion3D?: (recipe: FusionRecipeDef, onComplete: () => void) => void,
    private readonly onSetFusionRevealHold?: (active: boolean) => void
  ) {}

  public getSelectedRecipe(): FusionRecipeDef {
    return getFusionRecipeById(this.selectedRecipeId) ?? FUSION_RECIPES[0];
  }

  public syncCurrentRecipeTo3D(): void {
    const recipe = this.getSelectedRecipe();
    const minerFlags = recipe.requiredMiners.map(
      (ing) => this.state.getAvailableFusionMinerCount(ing.chibiId) >= ing.count
    );
    const oreFlags = recipe.requiredOres.map(
      (ing) => this.state.getFusionOreCount(ing.oreId) >= ing.count
    );
    const ingredientLabels: Array<{ label: string; countText: string }> = [
      ...recipe.requiredMiners.map((ing) => {
        const ch = getChibiById(ing.chibiId);
        const avail = this.state.getAvailableFusionMinerCount(ing.chibiId);
        return { label: ch?.name ?? ing.chibiId, countText: `${fmtInt(avail)}/${fmtInt(ing.count)}` };
      }),
      ...recipe.requiredOres.map((ing) => {
        const ore = getOreById(ing.oreId);
        const have = this.state.getFusionOreCount(ing.oreId);
        return { label: ore?.name ?? ing.oreId, countText: `${fmtInt(have)}/${fmtInt(ing.count)}` };
      }),
    ];
    const canFuse = this.state.canFuseRecipe(recipe.id);
    this.onSyncFusion3D?.(recipe, minerFlags, oreFlags, canFuse, ingredientLabels);
  }

  private clearSfxTimers(): void {
    for (const id of this.sfxTimers) {
      window.clearTimeout(id);
    }
    this.sfxTimers.length = 0;
  }

  public resetAnimating(): void {
    this.clearSfxTimers();
    this.fusing = false;
    this.revealedRecipe = null;
    this.onSetFusionRevealHold?.(false);
  }

  /** Choice popup shown when clicking the Plaza Altar station or Enhance dock button. */
  public renderAltarChoiceModal(): string {
    const readyFusions = this.state.getReadyFusionCount();
    const prism = getChibiById('prism-seraph');
    const fusionPreviewHtml = prism
      ? `<img src="${assetUrl(prism.poses.pose)}" alt="Chibi Fusion" class="w-[68px] h-[68px] object-contain" draggable="false" />`
      : FUSION_GATE_ICON_SVG;

    const bodyHtml = `
      <div class="w-full flex flex-col gap-3">
        <div class="text-[12.5px] font-bold text-[#334155] text-center">
          Choose which Cosmic Chamber to enter through the Plaza Altar.
        </div>
        <div class="grid grid-cols-2 @max-[580px]:grid-cols-1 gap-3">
          <div class="rounded-2xl border-[2.5px] border-[#14111d] bg-white p-4 flex flex-col items-center text-center gap-2.5">
            <div class="w-[78px] h-[78px] rounded-2xl border-[2.5px] border-[#14111d] bg-[#f3e8ff] flex items-center justify-center [&>.mam-3d-icon]:w-[58px] [&>.mam-3d-icon]:h-[58px]">
              ${enchantDiceIconHtml(58)}
            </div>
            <div class="text-[19px] font-black text-[#14111d] leading-tight">Enchant Altar</div>
            <div class="text-[12px] font-bold text-[#475569] leading-snug">
              Spin the Cosmic Clock to roll rare Auras &amp; Enchants for your Chibis.
            </div>
            <span class="mam-pill rounded-lg bg-[#f3e8ff] border-2 border-[#14111d] text-[11px] font-black tabular-nums text-[#6b21a8]">
              Owned: ${fmtInt(this.state.enchantDice)} Dice
            </span>
            <button
              type="button"
              class="mam-sheen-hover relative overflow-hidden mt-auto w-full py-2.5 px-4 rounded-xl border-[2.5px] border-[#14111d] bg-[#c084fc] hover:bg-[#d8b4fe] text-[#14111d] text-[14px] font-black cursor-pointer transition-transform duration-150 hover:scale-[0.97] active:scale-[0.94]"
              data-altar-choice="enchant"
            >
              Enter Enchant Altar
            </button>
          </div>

          <div class="rounded-2xl border-[2.5px] border-[#14111d] bg-white p-4 flex flex-col items-center text-center gap-2.5">
            <div class="w-[78px] h-[78px] rounded-2xl border-[2.5px] border-[#14111d] bg-[#e0f2fe] flex items-center justify-center">
              ${fusionPreviewHtml}
            </div>
            <div class="text-[19px] font-black text-[#14111d] leading-tight">Chibi Fusion</div>
            <div class="text-[12px] font-bold text-[#475569] leading-snug">
              Fuse 2–3 Chibis + Ores &amp; Gems in the 3D Synchro Chamber into Apex Units.
            </div>
            <span class="mam-pill rounded-lg border-2 border-[#14111d] text-[11px] font-black tabular-nums ${
              readyFusions > 0
                ? 'bg-[#bbf7d0] text-[#14532d]'
                : 'bg-[#e0f2fe] text-[#0369a1]'
            }">
              ${readyFusions > 0 ? `${readyFusions} Fusion Ready!` : `${FUSION_RECIPES.length} Exclusive Recipes`}
            </span>
            <button
              type="button"
              class="mam-sheen-hover relative overflow-hidden mt-auto w-full py-2.5 px-4 rounded-xl border-[2.5px] border-[#14111d] bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#14111d] text-[14px] font-black cursor-pointer transition-transform duration-150 hover:scale-[0.97] active:scale-[0.94]"
              data-altar-choice="fusion"
            >
              Enter Fusion World
            </button>
          </div>
        </div>
      </div>
    `;

    return renderModalShell({
      title: 'Altar Gateway',
      theme: 'worlds',
      iconHtml: FUSION_GATE_ICON_SVG,
      boxClass: 'w-[650px] max-w-[95%]',
      autoHeight: true,
      bodyHtml,
    });
  }

  public bindAltarChoiceEvents(root: HTMLElement): void {
    root.querySelector('[data-altar-choice="enchant"]')?.addEventListener('click', () => {
      audio.playSfx('teleport', { volume: 0.45 });
      this.onCloseModal();
      this.onSetSceneMode('altar');
    });
    root.querySelector('[data-altar-choice="fusion"]')?.addEventListener('click', () => {
      audio.playSfx('teleport', { volume: 0.45 });
      this.onCloseModal();
      this.syncCurrentRecipeTo3D();
      this.onSetSceneMode('fusion');
    });
  }

  /** Celestial Sanctuary Fusion HUD: left diamond Synchro showcase + right gold-framed parchment panel. */
  public renderFusionWorldHud(opts: {
    weatherHtml: string;
    audioBtnHtml: string;
    currencyRailHtml: string;
    toastStackHtml: string;
  }): string {
    const recipe = this.getSelectedRecipe();
    const canFuse = this.state.canFuseRecipe(recipe.id);
    const ownedRes = this.state.miners[recipe.resultChibiId] || 0;

    const recipeCardsHtml = FUSION_RECIPES.map((r) => {
      const ch = getChibiById(r.resultChibiId);
      const isSel = r.id === recipe.id;
      const isReady = this.state.canFuseRecipe(r.id);
      return `
        <button
          type="button"
          class="relative flex flex-col items-center justify-between gap-1 px-2 pt-2 pb-1.5 rounded-xl border-[2.5px] border-[#14111d] text-center cursor-pointer transition-transform duration-150 hover:scale-[0.97] active:scale-[0.94] min-h-[112px] @max-[920px]:min-h-[96px] ${
            isSel
              ? 'bg-[linear-gradient(180deg,#fef08a_0%,#fde047_100%)] ring-[2.5px] ring-inset ring-[#d97706]'
              : 'bg-[#ffffff] hover:bg-[#fef3c7]'
          }"
          data-fusion-select="${r.id}"
        >
          ${
            isReady
              ? `<span class="absolute top-1 right-1 z-[2] px-1.5 py-[1px] rounded-md border border-[#14111d] bg-[#4ade80] text-[#14111d] text-[8.5px] font-black uppercase leading-none">Ready</span>`
              : ''
          }
          <div class="w-12 h-12 @max-[920px]:w-10 @max-[920px]:h-10 rounded-xl flex items-center justify-center overflow-hidden [&_.mam-chibi-portrait_img]:max-w-[94%] [&_.mam-chibi-portrait_img]:max-h-[94%]">
            ${ch ? chibiPortraitHtml(ch, { usePose: true, draggable: false }) : ''}
          </div>
          <div class="w-full min-w-0 flex flex-col items-center leading-tight">
            <span class="w-full text-[11.5px] font-black text-[#14111d] truncate">${r.title}</span>
            <span class="w-full text-[9.5px] font-extrabold text-[#64748b] tabular-nums truncate">${ch ? `${fmtShort(ch.baseDps)}/s` : ''} &bull; ${r.passive.label}</span>
          </div>
          ${
            isSel
              ? `<span class="px-2 py-[1px] rounded-full border border-[#14111d] bg-[#fbbf24] text-[#14111d] text-[8.5px] font-black uppercase tracking-wider leading-tight">Selected</span>`
              : ''
          }
        </button>
      `;
    }).join('');

    const minerChipsHtml = recipe.requiredMiners
      .map((ing) => {
        const ch = getChibiById(ing.chibiId);
        const avail = this.state.getAvailableFusionMinerCount(ing.chibiId);
        const ok = avail >= ing.count;
        return `
          <div class="flex flex-col items-center justify-center text-center px-2 py-1 rounded-xl border-2 border-[#14111d] min-w-0 ${
            ok ? 'bg-[#dcfce7]' : 'bg-[#fee2e2]'
          }">
            <span class="w-full text-[10.5px] font-black text-[#14111d] truncate leading-tight">${ch?.name ?? ing.chibiId}</span>
            <span class="text-[10.5px] font-black tabular-nums leading-tight ${ok ? 'text-[#15803d]' : 'text-[#b91c1c]'}">${avail}/${ing.count}</span>
          </div>
        `;
      })
      .join('');

    const oreChipsHtml = recipe.requiredOres
      .map((ing) => {
        const ore = getOreById(ing.oreId);
        const have = this.state.getFusionOreCount(ing.oreId);
        const ok = have >= ing.count;
        return `
          <div class="flex flex-col items-center justify-center text-center px-2 py-1 rounded-xl border-2 border-[#14111d] min-w-0 ${
            ok ? 'bg-[#dcfce7]' : 'bg-[#fee2e2]'
          }">
            <span class="w-full text-[10.5px] font-black text-[#14111d] truncate leading-tight">${ore?.name ?? ing.oreId}</span>
            <span class="text-[10.5px] font-black tabular-nums leading-tight ${ok ? 'text-[#15803d]' : 'text-[#b91c1c]'}">${fmtInt(have)}/${fmtInt(ing.count)}</span>
          </div>
        `;
      })
      .join('');

    const gemsOk = this.state.gems >= recipe.gemCost;
    const fuseBtnCls = this.fusing
      ? 'bg-[#c084fc] text-white cursor-not-allowed opacity-95'
      : canFuse
        ? 'mam-sheen-hover bg-[linear-gradient(135deg,#6366f1,#8b5cf6,#38bdf8)] text-white hover:brightness-110 hover:scale-[0.98] active:scale-[0.95] cursor-pointer shadow-[0_3px_0_#14111d]'
        : 'bg-[linear-gradient(135deg,#94a3b8,#cbd5e1)] text-[#475569] cursor-not-allowed';

    const rev = this.revealedRecipe;
    const revChibi = rev ? getChibiById(rev.resultChibiId) : null;

    let panelBodyHtml: string;
    if (this.fusing) {
      panelBodyHtml = `
        <div class="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center gap-3 p-4">
          <span class="w-6 h-6 rounded-full animate-ping" style="background:${recipe.accentColor}"></span>
          <div class="text-[17px] font-black uppercase tracking-wider text-[#14111d]">
            ✦ Synchro Fusion in Progress... ✦
          </div>
          <div class="text-[12px] font-bold text-[#475569]">Converging Astral Chibis &amp; Crystal Ores</div>
        </div>
      `;
    } else if (rev) {
      panelBodyHtml = `
        <div class="flex-1 flex flex-col items-center justify-center text-center gap-3 p-2" data-fusion-reveal="true">
          <div class="mam-pill rounded-full bg-[#fde047] text-[#14111d] tracking-widest uppercase">
            ✦ Synchro Fusion Complete! ✦
          </div>
          <div class="flex items-center gap-3.5 w-full bg-white border-[2.5px] border-[#14111d] rounded-2xl p-3.5 text-left">
            <div class="w-[78px] h-[78px] rounded-xl border-2 border-[#14111d] bg-[#fcecc8] shrink-0 flex items-center justify-center overflow-hidden [&_.mam-chibi-portrait_img]:max-w-[94%] [&_.mam-chibi-portrait_img]:max-h-[94%]">
              ${revChibi ? chibiPortraitHtml(revChibi, { usePose: true, draggable: false }) : ''}
            </div>
            <div class="flex-1 min-w-0 flex flex-col gap-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[20px] font-black text-[#14111d] leading-tight">${rev.title}</span>
                ${renderRarityBadgeHtml('fusion')}
              </div>
              <div class="text-[11.5px] font-bold text-[#475569]">${rev.subtitle}</div>
              <div class="flex items-center gap-2 flex-wrap mt-0.5">
                ${revChibi ? `<span class="mam-pill bg-[#fef08a] text-[#14111d]">⚡ ${fmtShort(revChibi.baseDps)}/s Base DPS</span>` : ''}
                <span class="mam-pill bg-[#e0f2fe] text-[#0369a1]">★ Passive: ${rev.passive.label}</span>
              </div>
            </div>
          </div>
          <div class="text-[11.5px] font-black text-[#15803d]">
            Added to your Hotbar / Inventory — place on a Mine Plot to activate its Fusion Passive!
          </div>
          <button
            type="button"
            class="mam-sheen-hover relative overflow-hidden w-full py-3 px-6 rounded-xl border-[2.5px] border-[#14111d] bg-[#fde047] hover:bg-[#fef08a] text-[#14111d] text-[15px] font-black uppercase tracking-wider cursor-pointer transition-transform duration-150 hover:scale-[0.98] active:scale-[0.95]"
            data-action="dismiss-fusion-reveal"
          >
            Awesome! (Collect)
          </button>
        </div>
      `;
    } else {
      panelBodyHtml = `
        <div class="flex items-center gap-2.5 shrink-0">
          <span class="h-[2px] flex-1 bg-[#14111d]/18 rounded-full"></span>
          <span class="text-[11px] font-black uppercase tracking-[0.1em] text-[#475569]">Fusion Recipes</span>
          <span class="h-[2px] flex-1 bg-[#14111d]/18 rounded-full"></span>
        </div>

        <div class="w-full grid grid-cols-3 @max-[560px]:grid-cols-2 gap-2 @max-[920px]:gap-1.5 flex-1 min-h-0 content-start">
          ${recipeCardsHtml}
        </div>

        <div class="w-full rounded-xl border-[2.5px] border-[#14111d] bg-[#fdf4dc] p-2.5 flex flex-col gap-2 shrink-0">
          <div class="flex items-center gap-2">
            <span class="h-[1.5px] flex-1 bg-[#14111d]/15"></span>
            <span class="text-[10px] font-black uppercase tracking-[0.09em] text-[#475569]">Selected Recipe &amp; Requirements</span>
            <span class="h-[1.5px] flex-1 bg-[#14111d]/15"></span>
          </div>

          <div class="flex items-center justify-center gap-1.5 flex-wrap text-center leading-tight">
            <span class="text-[13.5px] font-black text-[#14111d]">${recipe.title}</span>
            <span class="text-[#94a3b8] font-black">&bull;</span>
            ${renderRarityBadgeHtml('fusion', 'is-compact')}
            <span class="text-[#94a3b8] font-black">&bull;</span>
            <span class="text-[11.5px] font-black text-[#0369a1]">${recipe.passive.label}</span>
            <span class="text-[#94a3b8] font-black">&bull;</span>
            <span class="text-[11.5px] font-bold text-[#475569]">Owned: ${fmtInt(ownedRes)}</span>
          </div>

          <div class="grid grid-cols-5 @max-[580px]:grid-cols-3 gap-1.5">
            ${minerChipsHtml}
            ${oreChipsHtml}
          </div>
        </div>

        <div class="w-full flex items-center gap-2.5 shrink-0">
          <div class="inline-flex items-center justify-center gap-1.5 px-3.5 h-[48px] rounded-xl border-[2.5px] border-[#14111d] ${
            gemsOk ? 'bg-white text-[#14111d]' : 'bg-[#fee2e2] text-[#b91c1c]'
          } text-[14.5px] font-black tabular-nums shrink-0">
            ${hudIconHtml('gem', 18, 'Gems')}
            <span>${fmtInt(recipe.gemCost)}</span>
          </div>
          <button
            type="button"
            class="relative overflow-hidden flex-1 h-[48px] rounded-xl border-[3px] border-[#14111d] text-[16px] font-black uppercase tracking-wider transition-transform duration-150 ${fuseBtnCls}"
            data-action="execute-fusion"
            ${!canFuse || this.fusing ? 'disabled' : ''}
          >
            ${this.fusing ? 'SYNCHRONIZING...' : 'FUSE CHIBI'}
          </button>
        </div>
      `;
    }

    return `
      ${opts.weatherHtml}
      <div class="${TW_TOP_CENTER} flex items-center gap-2.5 @max-[720px]:gap-1.5">
        <button class="h-11 @max-[720px]:h-9 min-w-[126px] @max-[720px]:min-w-[92px] px-4 @max-[720px]:px-3 rounded-2xl border-[3px] border-[#14111d] bg-[#fb923c] hover:bg-[#fdba74] text-[#14111d] text-[16px] @max-[720px]:text-[13.5px] font-black cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform duration-150 hover:scale-[0.97] active:scale-[0.94]" data-action="fusion-back">
          <span aria-hidden="true">&larr;</span><span>Back</span>
        </button>
        <button class="h-11 @max-[720px]:h-9 min-w-[148px] @max-[720px]:min-w-[112px] px-4 @max-[720px]:px-3 rounded-2xl border-[3px] border-[#14111d] bg-[#c084fc] hover:bg-[#d8b4fe] text-[#14111d] text-[16px] @max-[720px]:text-[13.5px] font-black cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform duration-150 hover:scale-[0.97] active:scale-[0.94]" data-action="switch-to-altar">
          ${hudIconHtml('enchant', 20, 'Enchant')}
          <span>Enchant Altar</span>
        </button>
      </div>

      ${opts.audioBtnHtml}
      ${opts.currencyRailHtml}

      <div class="absolute right-4 top-[82px] bottom-3.5 w-[min(595px,48vw)] @max-[920px]:inset-x-3 @max-[920px]:top-auto @max-[920px]:bottom-3 @max-[920px]:w-auto max-w-full pointer-events-auto flex flex-col justify-center">
        <div class="relative w-full max-h-full rounded-[20px] border-[3px] border-[#14111d] bg-[linear-gradient(155deg,#fef08a_0%,#d97706_45%,#f59e0b_85%,#fde68a_100%)] p-[6px] shadow-[0_12px_28px_rgba(0,0,0,0.45)] flex flex-col min-h-0">
          <span class="pointer-events-none absolute -top-1 -left-1 w-3.5 h-3.5 rounded-[4px] border-[2.5px] border-[#14111d] bg-[#fde047]" aria-hidden="true"></span>
          <span class="pointer-events-none absolute -top-1 -right-1 w-3.5 h-3.5 rounded-[4px] border-[2.5px] border-[#14111d] bg-[#fde047]" aria-hidden="true"></span>
          <span class="pointer-events-none absolute -bottom-1 -left-1 w-3.5 h-3.5 rounded-[4px] border-[2.5px] border-[#14111d] bg-[#fde047]" aria-hidden="true"></span>
          <span class="pointer-events-none absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-[4px] border-[2.5px] border-[#14111d] bg-[#fde047]" aria-hidden="true"></span>

          <div class="w-full h-full min-h-0 rounded-[14px] border-[2.5px] border-[#14111d] bg-[#fff8e7] px-4 py-3 @max-[920px]:p-2.5 flex flex-col gap-2.5 @max-[920px]:gap-2 overflow-y-auto mam-no-scrollbar">
            <div class="flex items-center justify-center gap-2 pb-1.5 border-b-2 border-[#14111d]/12 shrink-0">
              <span class="text-[#d97706] text-[16px]" aria-hidden="true">✦</span>
              <h2 class="m-0 text-[22px] @max-[920px]:text-[17px] font-black tracking-[0.06em] text-[#14111d] uppercase leading-none">Chibi Fusion</h2>
              <span class="text-[#d97706] text-[16px]" aria-hidden="true">✦</span>
            </div>

            ${panelBodyHtml}
          </div>
        </div>
      </div>

      ${opts.toastStackHtml}
    `;
  }

  public bindFusionWorldEvents(root: HTMLElement): void {
    root.querySelector('[data-action="fusion-back"]')?.addEventListener('click', () => {
      if (this.fusing) return;
      audio.playSfx('ui-close');
      this.onSetSceneMode('shop');
    });

    root.querySelector('[data-action="switch-to-altar"]')?.addEventListener('click', () => {
      if (this.fusing) return;
      audio.playSfx('teleport', { volume: 0.45 });
      this.onSetSceneMode('altar');
    });

    root.querySelectorAll<HTMLElement>('[data-fusion-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.fusing) return;
        const id = btn.dataset.fusionSelect;
        if (!id || id === this.selectedRecipeId) return;
        this.selectedRecipeId = id;
        audio.playSfx('ui-tab');
        this.syncCurrentRecipeTo3D();
        this.onRequestRender();
      });
    });

    root.querySelector('[data-action="dismiss-fusion-reveal"]')?.addEventListener('click', () => {
      audio.playSfx('coin-alt', { volume: 0.75 });
      this.revealedRecipe = null;
      this.onSetFusionRevealHold?.(false);
      this.syncCurrentRecipeTo3D();
      this.onRequestRender();
    });

    root.querySelector('[data-action="execute-fusion"]')?.addEventListener('click', () => {
      if (this.fusing) return;
      const recipe = this.getSelectedRecipe();
      if (!this.state.canFuseRecipe(recipe.id)) {
        audio.playSfx('ui-error');
        this.pushToast('Missing required unplaced Chibis, Ores, or Gems!');
        return;
      }

      this.clearSfxTimers();
      this.fusing = true;
      this.revealedRecipe = null;
      audio.playEnchantSpinStart();
      audio.playSfx('teleport', { volume: 0.65 });
      this.onRequestRender();

      // Multi-beat audio choreography matching Glass Shatter (520ms) -> 1-by-1 Prism Snap (1120..2545ms) -> Shatter Reveal (2780ms) -> Hero Landing (3160ms)
      this.sfxTimers.push(
        window.setTimeout(() => {
          if (!this.fusing) return;
          audio.playOreBreak('geode');
        }, 520)
      );
      for (let s = 0; s < 16; s++) {
        const snapMs = 1120 + s * 95;
        this.sfxTimers.push(
          window.setTimeout(() => {
            if (!this.fusing) return;
            audio.playCrystalScaleNote(s);
          }, snapMs)
        );
      }
      this.sfxTimers.push(
        window.setTimeout(() => {
          if (!this.fusing) return;
          audio.playCrystalChord('perfect');
        }, 2560),
        window.setTimeout(() => {
          if (!this.fusing) return;
          audio.playOreBreak('geode');
          audio.playCrystalChord('meteor');
        }, 2780),
        window.setTimeout(() => {
          if (!this.fusing) return;
          audio.playEnchantSpinLand(true);
          audio.playSfx('rare-fanfare', { volume: 0.85 });
        }, 3160)
      );

      const finish = (): void => {
        this.clearSfxTimers();
        this.fusing = false;
        const result = this.state.fuseChibiRecipe(recipe.id);
        if (result) {
          this.revealedRecipe = result;
          this.onSetFusionRevealHold?.(true);
          this.pushToast(`✦ Fused ${result.title}! (${result.passive.label})`);
        } else {
          audio.playSfx('ui-error');
          this.onSetFusionRevealHold?.(false);
          this.pushToast('Fusion failed — requirements changed.');
          this.syncCurrentRecipeTo3D();
        }
        this.onRequestRender();
      };

      if (this.onTriggerFusion3D) {
        this.onTriggerFusion3D(recipe, finish);
      } else {
        finish();
      }
    });
  }
}
