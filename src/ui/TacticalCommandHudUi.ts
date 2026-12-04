import type { SceneMode } from '../game/StageContract';
import type { TacticalCommandId, TacticalCommandSnapshot } from '../game/TacticalCommandDomain';

import { stickerIconHtml } from './HudIcons';

const COMBAT_MODES = new Set<SceneMode>(['mine', 'tower', 'omega', 'rift']);

const TACTICAL_BADGE_BASE_CLS =
  'w-[54px] @max-[720px]:w-[46px] h-[22px] @max-[720px]:h-[20px] inline-flex items-center justify-center rounded-lg border-[1.5px] border-[#14111d] text-[10px] @max-[720px]:text-[9px] font-mono font-black tabular-nums leading-none shrink-0 tracking-normal whitespace-nowrap text-center select-none';

function getTacticalBadgeClass(active: boolean, ready: boolean): string {
  const toneCls = active
    ? 'bg-[#ef4444] text-white'
    : ready
      ? 'bg-[#2ee59d] text-[#14111d]'
      : 'bg-[#475569] text-white';
  return `${TACTICAL_BADGE_BASE_CLS} ${toneCls}`;
}

function formatCommandBadge(active: boolean, ready: boolean, remainingSec: number, cooldownSec: number): string {
  if (active) return `${remainingSec.toFixed(1)}s`;
  if (ready) return 'READY';
  return `${Math.ceil(cooldownSec)}s`;
}

function focusReticleIconHtml(size = 22): string {
  return stickerIconHtml('focus_reticle', size, 'Focus Target');
}

function burstSyncIconHtml(size = 22): string {
  return stickerIconHtml('burst_sync', size, 'Burst Sync');
}

function buildCommandButtonHtml(opts: {
  id: TacticalCommandId;
  hotkey: string;
  title: string;
  subtitle: string;
  iconHtml: string;
  wellBg: string;
  accentBar: string;
  readyBgCls: string;
  activeBgCls: string;
  active: boolean;
  ready: boolean;
  remainingSec: number;
  cooldownSec: number;
}): string {
  const stateCls = opts.active
    ? `${opts.activeBgCls} ring-2 ring-[#fde047]`
    : opts.ready
      ? opts.readyBgCls
      : 'bg-[#e2e8f0] text-[#64748b] opacity-85';
  const badgeCls = getTacticalBadgeClass(opts.active, opts.ready);

  return `
    <button
      type="button"
      class="relative overflow-hidden pointer-events-auto flex items-center justify-between gap-2.5 pl-2 pr-2.5 pt-2 pb-1.5 @max-[720px]:pl-1.5 @max-[720px]:pr-2 rounded-2xl border-[2.5px] border-[#14111d] cursor-pointer transition-[transform,filter] duration-100 hover:-translate-y-0.5 hover:brightness-105 active:scale-95 disabled:cursor-not-allowed ${stateCls}"
      data-tactical-cmd="${opts.id}"
      ${!opts.ready ? 'disabled' : ''}
      title="${opts.title} (${opts.hotkey}) — ${opts.subtitle}"
    >
      <span class="absolute top-0 inset-x-0 h-[3.5px] border-b border-[#14111d]/30 pointer-events-none" style="background:${opts.accentBar}"></span>
      <div class="flex items-center gap-2 min-w-0 text-left">
        <div class="relative w-8 h-8 @max-[720px]:w-7 @max-[720px]:h-7 rounded-xl border-2 border-[#14111d] flex items-center justify-center shrink-0" style="background:${opts.wellBg}">
          ${opts.iconHtml}
          <span class="absolute -top-1.5 -left-1.5 min-w-[16px] h-4 px-1 rounded-md border-[1.5px] border-[#14111d] bg-[#14111d] text-[#fde047] text-[9px] font-black leading-none flex items-center justify-center">${opts.hotkey}</span>
        </div>
        <div class="min-w-0">
          <div class="text-[11px] @max-[720px]:text-[10px] font-black leading-none text-[#14111d] uppercase tracking-[0.04em] whitespace-nowrap">${opts.title}</div>
          <div class="text-[9.5px] @max-[720px]:hidden font-extrabold leading-tight text-[#4c4269] whitespace-nowrap mt-0.5">${opts.subtitle}</div>
        </div>
      </div>
      <span
        class="${badgeCls}"
        data-tactical-badge="${opts.id}"
      >${formatCommandBadge(opts.active, opts.ready, opts.remainingSec, opts.cooldownSec)}</span>
    </button>
  `;
}

/** Renders the two Sticker-Pop Tactical Command pills for active combat scenes. */
export function renderTacticalCommandBarHtml(
  snapshot: TacticalCommandSnapshot,
  sceneMode: SceneMode,
  floatingMine = false
): string {
  if (!COMBAT_MODES.has(sceneMode)) return '';
  const focusSub = sceneMode === 'mine' ? 'Focus 1 Ore +85% DMG' : 'Focus Target +45% DMG';
  const burstSub = sceneMode === 'mine' ? '+120% Crit DMG & +30% Fever' : '+120% Crit DMG & +20% DMG';
  const wrapCls = floatingMine
    ? 'absolute bottom-[122px] @max-[860px]:bottom-[108px] left-1/2 -translate-x-1/2 z-[19] flex items-center justify-center gap-2.5 pointer-events-none'
    : 'flex items-center justify-center gap-2.5 pointer-events-auto';

  return `
    <div class="${wrapCls}" data-tactical-bar="true">
      ${buildCommandButtonHtml({
        id: 'focus_target',
        hotkey: 'Q',
        title: 'FOCUS TARGET',
        subtitle: focusSub,
        iconHtml: focusReticleIconHtml(20),
        wellBg: 'radial-gradient(circle at 35% 30%,#ffffff,#fecdd3 82%)',
        accentBar: 'linear-gradient(90deg,#ff3b5c,#fb7185)',
        readyBgCls: 'bg-[linear-gradient(180deg,#fff8e7_0%,#ffe4e6_100%)]',
        activeBgCls: 'bg-[#fda4af]',
        active: snapshot.focus.active,
        ready: snapshot.focus.ready,
        remainingSec: snapshot.focus.remainingSec,
        cooldownSec: snapshot.focus.cooldownSec,
      })}
      ${buildCommandButtonHtml({
        id: 'burst_sync',
        hotkey: 'E',
        title: 'BURST SYNC',
        subtitle: burstSub,
        iconHtml: burstSyncIconHtml(20),
        wellBg: 'radial-gradient(circle at 35% 30%,#ffffff,#fef08a 82%)',
        accentBar: 'linear-gradient(90deg,#f59e0b,#fde047,#38bdf8)',
        readyBgCls: 'bg-[linear-gradient(180deg,#fff8e7_0%,#fef9c3_100%)]',
        activeBgCls: 'bg-[#fde047]',
        active: snapshot.burst.active,
        ready: snapshot.burst.ready,
        remainingSec: snapshot.burst.remainingSec,
        cooldownSec: snapshot.burst.cooldownSec,
      })}
    </div>
  `;
}

/** Updates active/cooldown state of the Tactical Command buttons on the 100ms tick without re-rendering HUD. */
export function updateTacticalCommandBarDom(root: HTMLElement, snapshot: TacticalCommandSnapshot): void {
  const bar = root.querySelector<HTMLElement>('[data-tactical-bar="true"]');
  const fText = formatCommandBadge(snapshot.focus.active, snapshot.focus.ready, snapshot.focus.remainingSec, snapshot.focus.cooldownSec);
  const bText = formatCommandBadge(snapshot.burst.active, snapshot.burst.ready, snapshot.burst.remainingSec, snapshot.burst.cooldownSec);
  const stateKey = `${snapshot.focus.active ? 1 : 0}:${snapshot.focus.ready ? 1 : 0}:${fText}|${snapshot.burst.active ? 1 : 0}:${snapshot.burst.ready ? 1 : 0}:${bText}`;
  if (bar && bar.dataset.tacticalKey === stateKey) return;
  if (bar) bar.dataset.tacticalKey = stateKey;

  const entries: Array<{
    id: TacticalCommandId;
    active: boolean;
    ready: boolean;
    badgeText: string;
  }> = [
    { id: 'focus_target', active: snapshot.focus.active, ready: snapshot.focus.ready, badgeText: fText },
    { id: 'burst_sync', active: snapshot.burst.active, ready: snapshot.burst.ready, badgeText: bText },
  ];

  for (const entry of entries) {
    const btn = root.querySelector<HTMLButtonElement>(`[data-tactical-cmd="${entry.id}"]`);
    if (btn) {
      btn.disabled = !entry.ready;
      btn.classList.toggle('ring-2', entry.active);
      btn.classList.toggle('ring-[#fde047]', entry.active);
      btn.classList.toggle('opacity-85', !entry.ready && !entry.active);
    }
    const badge = root.querySelector<HTMLElement>(`[data-tactical-badge="${entry.id}"]`);
    if (badge) {
      const nextCls = getTacticalBadgeClass(entry.active, entry.ready);
      if (badge.textContent !== entry.badgeText) badge.textContent = entry.badgeText;
      if (badge.className !== nextCls) badge.className = nextCls;
    }
  }
}

export function bindTacticalCommandEvents(
  root: HTMLElement,
  onTrigger: (cmd: TacticalCommandId) => void
): void {
  root.querySelectorAll<HTMLElement>('[data-tactical-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.tacticalCmd as TacticalCommandId | undefined;
      if (cmd === 'focus_target' || cmd === 'burst_sync') {
        onTrigger(cmd);
      }
    });
  });
}
