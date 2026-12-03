import { audio } from '../audio/AudioManager';
import { GameSettings, gameSettings, GraphicsQuality } from '../game/GameSettings';
import { renderModalShell } from './HudShared';

const QUALITY_OPTIONS: ReadonlyArray<{
  id: GraphicsQuality;
  label: string;
  desc: string;
}> = [
  { id: 'low', label: 'Low', desc: 'Max FPS • Shadows & Weather FX Off' },
  { id: 'medium', label: 'Medium', desc: 'Balanced • 50% Weather Particles' },
  { id: 'high', label: 'High', desc: 'Full Sharpness • Shadows & Weather On' },
];

const GEAR_ICON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
  <path d="M12 8.5A3.5 3.5 0 1 0 12 15.5A3.5 3.5 0 1 0 12 8.5Z" fill="#38bdf8" stroke="#14111d" stroke-width="2"/>
  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" stroke="#14111d" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export class SettingsModalUi {
  constructor(
    private readonly settings: GameSettings = gameSettings,
    private readonly pushToast: (msg: string) => void = () => undefined,
    private readonly requestRender: () => void = () => undefined
  ) {}

  public renderModal(): string {
    const s = this.settings.get();
    const muted = audio.isMuted();
    const bgmPct = Math.round(s.bgmVolume * 100);
    const sfxPct = Math.round(s.sfxVolume * 100);
    const activeQualityMeta = QUALITY_OPTIONS.find((q) => q.id === s.graphicsQuality) ?? QUALITY_OPTIONS[2];

    const qualityBtnsHtml = QUALITY_OPTIONS.map((opt) => {
      const isSelected = s.graphicsQuality === opt.id;
      const cls = isSelected
        ? 'border-[#14111d] bg-[#38bdf8] text-[#14111d]'
        : 'border-[#14111d] bg-[#fcecc8] text-[#5b526e] hover:bg-[#fde047] hover:text-[#14111d]';
      return `
        <button
          type="button"
          class="flex-1 py-2.5 px-3 rounded-xl border-2 text-[14px] font-black cursor-pointer transition-[transform,filter,background] duration-150 ease-out active:scale-[0.97] ${cls}"
          data-settings-quality="${opt.id}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          ${opt.label}
        </button>
      `;
    }).join('');

    const togglePill = (on: boolean): string =>
      on
        ? 'border-2 border-[#14111d] bg-[#2ee59d] text-[#14111d]'
        : 'border-2 border-[#14111d] bg-[#e2e8f0] text-[#5b526e]';

    const mutePill = muted
      ? 'border-2 border-[#14111d] bg-[#ff3b5c] text-white'
      : 'border-2 border-[#14111d] bg-[#38bdf8] text-[#14111d]';

    const bodyHtml = `
      <div class="w-full flex flex-col gap-3.5 text-left">
        <section class="mam-inspector-well p-3.5 rounded-2xl flex flex-col gap-2.5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-[14px] font-black text-[#14111d] tracking-wide uppercase">Graphics Quality</div>
              <div class="text-[12px] font-bold text-[#5b526e]" data-settings-quality-desc="true">${activeQualityMeta.desc}</div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            ${qualityBtnsHtml}
          </div>
        </section>

        <section class="mam-inspector-well p-3.5 rounded-2xl flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <div class="text-[14px] font-black text-[#14111d] tracking-wide uppercase">Audio</div>
            <button
              type="button"
              class="px-3.5 py-1.5 rounded-xl text-[12px] font-black uppercase tracking-wide cursor-pointer transition-[transform,filter] duration-150 hover:brightness-105 active:scale-[0.97] ${mutePill}"
              data-settings-action="toggle-mute"
            >
              ${muted ? 'Muted' : 'Audio ON'}
            </button>
          </div>

          <label class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between text-[13px] font-black text-[#14111d]">
              <span>Music (BGM)</span>
              <span class="tabular-nums text-[#0284c7]" data-settings-val="bgm">${bgmPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value="${bgmPct}"
              data-settings-slider="bgm"
              class="w-full accent-[#ff4d2e] cursor-pointer h-2 rounded-lg bg-[#fcecc8]"
              aria-label="Music Volume"
            />
          </label>

          <label class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between text-[13px] font-black text-[#14111d]">
              <span>Sound Effects (SFX)</span>
              <span class="tabular-nums text-[#0284c7]" data-settings-val="sfx">${sfxPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value="${sfxPct}"
              data-settings-slider="sfx"
              class="w-full accent-[#ff4d2e] cursor-pointer h-2 rounded-lg bg-[#fcecc8]"
              aria-label="Sound Effects Volume"
            />
          </label>
        </section>

        <section class="mam-inspector-well p-3.5 rounded-2xl flex items-center justify-between gap-3">
          <div>
            <div class="text-[14px] font-black text-[#14111d] tracking-wide uppercase">Damage Popups</div>
            <div class="text-[12px] font-bold text-[#5b526e]">Show floating damage numbers when mining</div>
          </div>
          <button
            type="button"
            class="min-w-[74px] px-3.5 py-1.5 rounded-xl text-[13px] font-black uppercase tracking-wide cursor-pointer transition-[transform,filter] duration-150 hover:brightness-105 active:scale-[0.97] ${togglePill(s.showDamagePopups)}"
            data-settings-action="toggle-dmg-popups"
            aria-pressed="${s.showDamagePopups ? 'true' : 'false'}"
          >
            ${s.showDamagePopups ? 'ON' : 'OFF'}
          </button>
        </section>

        <section class="mam-inspector-well p-3.5 rounded-2xl flex items-center justify-between gap-3">
          <div>
            <div class="text-[14px] font-black text-[#14111d] tracking-wide uppercase">30 FPS Battery Saver</div>
            <div class="text-[12px] font-bold text-[#5b526e]">Caps frame rate to 30 FPS to keep mobile cool & smooth</div>
          </div>
          <button
            type="button"
            class="min-w-[74px] px-3.5 py-1.5 rounded-xl text-[13px] font-black uppercase tracking-wide cursor-pointer transition-[transform,filter] duration-150 hover:brightness-105 active:scale-[0.97] ${togglePill(s.fpsCap === 30)}"
            data-settings-action="toggle-fps-cap"
            aria-pressed="${s.fpsCap === 30 ? 'true' : 'false'}"
          >
            ${s.fpsCap === 30 ? '30 FPS' : '60 FPS'}
          </button>
        </section>
      </div>
    `;

    return renderModalShell({
      title: 'Settings',
      theme: 'settings',
      iconHtml: GEAR_ICON_SVG,
      boxClass: 'w-[500px] max-w-[94%]',
      autoHeight: true,
      bodyHtml,
    });
  }

  public bindEvents(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>('[data-settings-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const quality = btn.dataset.settingsQuality as GraphicsQuality | undefined;
        if (quality !== 'low' && quality !== 'medium' && quality !== 'high') return;
        this.settings.update({ graphicsQuality: quality });
        audio.playSfx('ui-click', { volume: 0.45 });
        const label = quality[0].toUpperCase() + quality.slice(1);
        this.pushToast(`Graphics: ${label}`);
        this.requestRender();
      });
    });

    root.querySelectorAll<HTMLInputElement>('[data-settings-slider]').forEach((input) => {
      input.addEventListener('input', () => {
        const kind = input.dataset.settingsSlider;
        const pct = Math.max(0, Math.min(100, Math.round(Number(input.value) || 0)));
        const readout = root.querySelector<HTMLElement>(`[data-settings-val="${kind}"]`);
        if (readout) readout.textContent = `${pct}%`;
        if (kind === 'bgm') {
          this.settings.update({ bgmVolume: pct / 100 });
        } else if (kind === 'sfx') {
          this.settings.update({ sfxVolume: pct / 100 });
        }
      });
      input.addEventListener('change', () => {
        if (input.dataset.settingsSlider === 'sfx') {
          audio.playSfx('ui-click', { volume: 0.5 });
        }
      });
    });

    root.querySelector<HTMLElement>('[data-settings-action="toggle-mute"]')?.addEventListener('click', () => {
      const nextMuted = audio.toggleMuted();
      this.pushToast(nextMuted ? 'Audio Muted' : 'Audio On');
      this.requestRender();
    });

    root.querySelector<HTMLElement>('[data-settings-action="toggle-dmg-popups"]')?.addEventListener('click', () => {
      const next = !this.settings.get().showDamagePopups;
      this.settings.update({ showDamagePopups: next });
      audio.playSfx('ui-click', { volume: 0.45 });
      this.pushToast(`Damage Popups: ${next ? 'ON' : 'OFF'}`);
      this.requestRender();
    });

    root.querySelector<HTMLElement>('[data-settings-action="toggle-fps-cap"]')?.addEventListener('click', () => {
      const nextCap = this.settings.get().fpsCap === 30 ? 60 : 30;
      this.settings.update({ fpsCap: nextCap });
      audio.playSfx('ui-click', { volume: 0.45 });
      this.pushToast(`Frame Cap: ${nextCap} FPS`);
      this.requestRender();
    });
  }
}
