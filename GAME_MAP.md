# PETA STRUKTUR GAME — My Anime Mine 2D (`my_chibi_mine`)

2D PixiJS v8 chibi mining idle game built with **TypeScript + Vite + PixiJS v8 + Tailwind CSS v4** (`my_chibi_mine`).
Baca peta ini terlebih dahulu untuk menemukan modul, jumlah baris, dan anchor simbol dengan cepat tanpa membaca file besar dari awal hingga akhir.

> **Terakhir diverifikasi**: `2026-12-04` (setelah **Full-Scene Render Loading Screen (`index.html`, `LoadingScreenUi.ts`, `MineStage2D.waitUntilModeReady`, semua arena & transisi world)**, **Sticker-Pop Plaza Chibi Chat Bubbles (`ShopAltarStage2D.ts`, `WorldOverlayHudUi.ts`, `global.css`)**, **Full Chibi Auto-Battle (`0.5s` staggered attack interval, penghapusan Ult/Charge, Tap-Tap, & Hyper Encore)**, **Core Chibi Mastery & Fever Tempo Research Nodes (`ResearchData.ts`, `PlotUnitsDomain.ts`)**, **Enhanced Meteor / Golden Vein / Crystal Surge / Variant Ore HP Bars (`WorldOverlayHudUi.ts`, `hud-battle.css`)**, **Animated 4×2 Rift Portal (`rift_portal_{active,inactive}.webp`)**, **5-Ore Quincunx Pit (`OrePit2D.ts`)**, & **7-Tier Mini Laser + 4×2 Impact VFX (`SkillVfx2D.ts`)**). Ukur ulang anchor dengan `Select-String` jika file berubah.
> **Watchlist modul >= 1.000 baris**: `MineStage2D.ts` (`1.535`), `GameData.ts` (`1.140`), `GameState.ts` (`1.135`), & `ChibiCatalog.ts` (`1.128`); seluruh file `src/` lainnya `<= 960` baris.

<details>
<summary>Riwayat update besar terbaru (Loading Screen All-Scene Render Gate, Plaza Bubble Overhaul, Full Auto-Battle 0.5s & Core Research Overhaul, Meteor/Vein Ore HP Bars, Rift Portal + 5-Ore Pit + 7-Tier Laser/Impact VFX)</summary>

- **Full-Scene Render Loading Screen (`index.html`, `LoadingScreenUi.ts`, `PixiAppHost.ts`, `MineStage2D.ts`, `main.ts`)**:
  - **First-Paint Overlay (`#mamLoadingScreen`)**: Tampil sejak parse HTML awal (`game_banner.webp`, progress bar `tabular-nums`, label fase), menahan gameplay + `cgLoadingStop()` hingga `document.fonts.ready`, `PixiAppHost.whenInitialized()`, decode backdrop/prop/Chibi/Ore/VFX, `waitForRenderedHudImages()`, dan 2 live frames (`waitForFrames(2)`) selesai.
  - **All-Mode & World Transition Gate**: Berlaku juga saat masuk **Plaza (`shop`)**, **Enchant Altar (`altar`)**, **Fusion (`fusion`)**, **Gem Tower (`tower`)**, **Omega Boss (`omega`)**, **Rift Boss (`rift`)**, maupun **travel antar-World** (`waitUntilModeReady`, `whenReady()` per stage/arena), sembari membekukan timer 30s boss/combat via `setTransitionPaused`.

- **Sticker-Pop Plaza Chibi Chat Bubbles (`ShopAltarStage2D.ts`, `WorldOverlayHudUi.ts`, `global.css`, `StageContract.ts`)**:
  - **Positioning & Layering Fix**: Pemisahan outer `style.translate` dan inner `transform:translate(-50%,-100%)` (bebas konflik Tailwind `translate`), anchor kepala `w.y - 94`, viewport edge clamp, serta z-index `#shopBubbleLayer` `z-[17]` di atas papan stall (`z-[16]`) dengan per-ID DOM diffing anti-kedip.
  - **Sticker-Pop Card & Anti-Overlap Dialogue**: 12 dialog variatif dengan nama & dot `accentColor` Chibi, max `2` bubble aktif dengan jarak horizontal `>= 165px`, animasi `mamPlazaBubblePop`, dan fade-in/out halus.

- **Full Chibi Auto-Battle, Core Research Overhaul & Enhanced Ore/Vein/Meteor HP Bars (`OverclockDomain.ts`, `ResearchData.ts`, `SkillVfx2D.ts`, `WorldOverlayHudUi.ts`, `hud-battle.css`)**:
  - **Seragam `0.5s` Staggered Auto-Battle**: Seluruh sistem Chibi Ult/Charge, manual tap-tap (Mine/Tower/Omega/Rift), `TapComboHelper.ts`, Buff Tap DMG di Overclock Fever, dan tier `Hyper Encore` dihapus; seluruh Chibi menyerang tiap `0.5s` (`CHIBI_ATTACK_INTERVAL_SEC`) dengan jeda awal merata `0.05s..0.45s` (`computeInitialAttackDelay`), sementara Lv.3 `HYPER FEVER LV.3` berjalan via timer countdown normal.
  - **Core Chibi Mastery & Fever Tempo (`ResearchData.ts`, `PlotUnitsDomain.ts`, `GameState.ts`)**: 6 node lama `core-strike-1..6` (`tapDamageFlat`) diganti menjadi `core-tempo-1` (*Swift Surge* `+respawnSpeedPct`), `core-crit-1` (*Precision Aura* `+chibiCritChancePct`), `core-gems-1` (*Gem Resonance* `+gemGainPct`), `core-critdmg-1` (*Shatter Force* `+chibiCritDmgPct`), `core-fever-1` (*Overclock Dynamo* `+feverChargePct`), dan `core-apex-dmg-1` (*Sovereign Might* `+minerDmgPct`).
  - **Upgrade Bar HP Ore, Vein & Meteor (`WorldOverlayHudUi.ts`, `hud-battle.css`)**: Nameplate dual-tone gelap `.mam-ore-plaque` + track cel-shaded `.mam-ore-track` lengkap dengan specular gloss (`.mam-ore-gloss`), segmented ticks (`.mam-ore-ticks`), serta stripe energi animasi (`.mam-ore-fill-stripes`) khusus Meteor, Pit Event (*Golden Vein* / *Crystal Surge*), dan varian `common`/`vein`/`geode`.

- **Animated Rift Portal, 5-Ore Pit & 7-Tier Laser + Impact Sprite VFX (`MineStage2D.ts`, `OrePit2D.ts`, `SkillVfx2D.ts`, `SpriteAssetBank.ts`, `ArenaSquad2D.ts`, `TowerArena2D.ts`, `BossArena2D.ts`)**:
  - **Rift Portal (`rift_portal_active.webp` / `rift_portal_inactive.webp`)**: `4×2` animated sprite-sheet (`12 FPS` + pulse saat terbuka, `6 FPS` saat mati) dengan dark void backing terpusat di archway W1–W12 (`getRiftPortalFrameIndex`, `syncRiftPortalAnimation`).
  - **5-Ore Quincunx Pit (`OrePit2D.ts`, `MineStage2D.ts`)**: `PIT_NODE_COUNT = 5` dalam formasi `2-1-2` (`PIT_NODE_OFFSETS`, `centerX: 837, centerY: 396` di W1–W12) dengan respawn independen, variasi ore anti-duplikat antar-slot, dan targeting `preferredNodeIndex` dari 5 Chibi.
  - **7-Tier Mini Laser + Impact VFX (`SkillVfx2D.ts`, `public/vfx/attacks/*.webp`)**: 7 laser mini (`tier_lasers.webp` 1×7: `basic`, `arcane`, `fusion`, `twin`, `omega`, `anomaly`, `novel`) menembak dari tengah badan Chibi `(x, y - 0.5h)` lalu memicu `4×2` impact sprite ber-pool tepat di titik tengah ore/boss (`0.035s` delay) di mode Mine, Tower, Omega, dan Rift.

- **Illustrated Sanctuaries, Arenas & UI-Kit Redesign (`public/stages/*.jpg`, `public/enchants/altar_{wheel,needle}.webp`, `ShopAltarStage2D.ts`, `FusionStage2D.ts`, `TowerArena2D.ts`, `BossArena2D.ts`)**:
  - **Shop Plaza (`shop_plaza.jpg`)**: 8 hitbox stasiun selaras balkon & kios (`omega-left`/`tower`/`omega-right`, `sell`/`altar`/`gems`, `pickaxe`/`forge`), plus hover polish pada `[data-shop-station]` / `.mam-shop-badge-card` (`hud-base.css`).
  - **Enchant Altar (`altar_sanctuary.jpg`, `AltarShopHudUi.ts`, `ShopAltarStage2D.ts`)**: UI-Kit Roda Zodiak Emas & Jarum Pedang (`altar_wheel.webp` + `altar_needle.webp`) di `(338, 392)` dengan 10 soket orb presisi (`ALTAR_WHEEL_SOCKET_OFFSETS`) + sinar pemenang (`altarGlowGfx`), serta panel kanan perkamen berbingkai emas.
  - **Chibi Fusion (`altar_sanctuary.jpg`, `FusionHudUi.ts`, `FusionStage2D.ts`)**: Showcase Sinchro kiri terbuka di lantai observatorium + panel kanan perkamen berbingkai emas (`2×3` `Fusion Recipes`).
  - **Battle Tower (`tower_arena.jpg`, `TowerArena2D.ts`) & Boss Arenas (`omega_arena.jpg`, `rift_arena.jpg`, `BossArena2D.ts`)**: 5 pad Chibi auto-battle di kiri & target ore/boss di kanan dengan Aegis hex-cage barrier visual pada Wave 10 Boss Shield.
- **Chibi Upgrade 2-Column Layout & 14 FPS 4×2 Enchant Aura (`PlotInspectUi.ts`, `ChibiSprite2D.ts`, `hud-fx.css`)**:
  - Layout 2 kolom Plot Inspector tanpa podium lingkaran, 14 FPS `4×2` Enchant Aura Sprite-Sheet (`ENCHANT_AURA_SIZE_RATIO = 1.62`), serta migrasi penuh PixiJS v8 2D Stage W1–W12.

</details>

---

## 1. ATURAN KERJA SINGKAT

1. **Verifikasi wajib setelah edit**: jalankan `npm.cmd test` + `npm.cmd run build` (Vitest `129` tests + `tsc --noEmit && vite build`), plus smoke-test browser di `npm.cmd run dev` jika UI/stage berubah.
2. **UI Styling**: gunakan utility classes Tailwind CSS v4 (atau konstanta `TW_*` di `src/ui/HudShared.ts`). Tema UI adalah **Sticker-Pop Deluxe** (Warm Cream `#fff8e7`/`#fcecc8`/`#ffffff`, border `#14111d`, zero outer drop shadows, font `Rubik` + `Fredoka`, `.mam-modal`, `.mam-wing-rail`, `.mam-title-plaque`, `.mam-inspector-well`, `.mam-hotbar-dock`, `.mam-rarity-badge`, `.mam-no-scrollbar`, `@media (forced-colors: active)`) pada `src/styles/hud.css` dan 8 partial CSS-nya (`hud-{base,rarity,fx,modals,hotbar,widgets,battle,fever}.css`).
3. **Jaga kebersihan modul UI & State**: jaga file UI/State tetap ringkas (`<= ~950` baris bila memungkinkan); pecah layar/modal atau domain state baru ke modul terpisah di `src/ui/` atau `src/game/` (tanpa circular import terhadap `GameState`) lalu delegasikan dari `GameHud.ts` / `GameState.ts`.
4. **Pure game logic & 2D invariants**: pertahankan pure helper (`applyNodeDamagePure`, `rollEnchantDef`, `getEnchantAuraFrameIndex`, dll.) agar unit test Vitest (`tests/stage-2d.test.ts`, `tests/state-modules.test.ts`, `tests/hud-modules.test.ts`) berjalan headless tanpa WebGL/DOM penuh.
5. **Aset `public/`**: jangan timpa atau hapus sprite/stage/audio tanpa permintaan eksplisit user.

---

## 2. PETA FILE (`my_chibi_mine`)

### Root, Konfigurasi & `.agent/`

| File | Deskripsi |
|---|---|
| `index.html` | Entry HTML + inline Sticker-Pop pre-render loading screen (`#mamLoadingScreen`, `204` baris), Google Fonts `Rubik`/`Fredoka` + 6 Fever fonts |
| `.gitignore` | Ignore `node_modules/`, `dist/`, `.vite/`, `_tmp/` (scratch scripts), file lokal/OS |
| `.github/workflows/deploy.yml` | GitHub Actions auto test, Vite build & deploy ke GitHub Pages (`main`) |
| `package.json` / `package-lock.json` | Dependencies: `pixi.js` (`^8.23.0`), `@tailwindcss/vite`, `tailwindcss`, `typescript`, `vitest`, `@types/node` |
| `vite.config.ts` | Standalone Vite + Tailwind CSS v4 (`base: './'`, `manualChunks`: `pixi-vendor`, `game-2d`, `game-ui`) |
| `tsconfig.json` | TypeScript strict config |
| `GAME_MAP.md` | Peta struktur file & anchor (dokumen ini) |
| `docs/superpowers/` | Design specs & implementation plans (`specs/`, `plans/`) |
| `.agent/rules/threejs-ts-standards.md` | Aturan standar TypeScript & render loop (legacy nama file dipertahankan) |
| `.agent/skills/crazygames-sdk-v3/SKILL.md` | Standar lifecycle hooks SDK v3, pause/audio mute (`adStarted`/`adFinished`/`adError`), & larangan external links |
| `.agent/skills/ui-hud-design/SKILL.md` | Standar HUD, `tabular-nums`, viewport-first HUD, `pointer-events` discipline, & responsivitas iframe/desktop |
| `.agent/skills/procedural-3d-assets/SKILL.md` | Referensi standar aset prosedural |

### Entry, SDK, Audio & Tests

| File | Baris | Ringkasan & Anchor |
|---|---|---|
| `src/main.ts` | 535 | Bootstrap `MineStage2D` (`IMineStage`), `GameState`, `LoadingScreenController` (`beginStageTransition` untuk boot, World travel, & semua SceneMode via `waitUntilModeReady`/`waitForDocumentFonts`/`waitForRenderedHudImages`), `GameHud` (plot drop, Fusion ops/`onFusionAnchors`/`setFusionRevealHold`, Omega ops/`setOmegaBattleActive`/`triggerOmegaTierShockwave`, Rift `onRiftFighterStrike`, Tower `onTowerFighterStrike`, auto-battle crit recording `recordCritTap`, `onFpsUpdate`, `setFpsCap`, `setPageHidden` on `visibilitychange`, `setModalBackdropThrottled`, weather & CC0 `AudioManager` sync w/ `playBarrageHitSfx`, offline modal, `spawnLootVacuum`, `spawnPitEvent`, `spawnMeteorIfAllowed`, `canTutorialInteract`, dev auto-unlock `?unlock=1` / `__unlockAllChibis`), CrazyGames SDK & game loop |
| `src/sdk/crazygames.ts` | 259 | CrazyGames SDK v3 wrapper (`isAdPlaying`, `cgInit`, `cgBindAdLifecycle`, `isCrazyGamesEnv`, `cgLoadingStart`, `cgGameplayStart`, `cgHappyTime`, `cgRequestRewardedAd`, `cgTryMidgameAd`) |
| `src/audio/AudioManager.ts` | 799 | Web Audio SFX synth (`PRELOAD_SFX`, `playBarrageHitSfx` 65ms crescendo ore-hit + synthesized blade-slash, `playMutationRoll`, `playEnchantSpinStart`, `playEnchantSpinLand`, `playEnchantEquip`, `playCrystalScaleNote`, `playCrystalChord`, `getMusicalScaleRate`) & HTMLAudio BGM (`setSceneMode`, `playOreHit`, `playOreBreak`, mute persistence, `setBgmVolumeScale`, `setSfxVolumeScale`, `setAdMuted`, `isEffectivelyMuted`) |
| `tests/hud-modules.test.ts` | 2.631 | **59 Vitest specs**: modul UI, `LoadingScreenController` (`reopen`, monotonic progress, `main.ts`/`index.html` gate), `GameSettings`, `AudioManager`, `SettingsModalUi`, `OfflineModalUi`, `BountiesModalUi`, `DailyLoginModalUi`, `IndexModalUi`, `LootVacuumFx`, Overclock Fever Tier 1–3 gauge/FX (tanpa tap/Encore), Hotbar & Backpack, `TowerUi`/`TowerArenaHudUi`, `ShopModalsUi`/`TwinSummonCutscene`, `TwinTrialModalUi`, `PlotInspectUi`, `OmegaBossModalUi`/`OmegaArenaHudUi`/`HudOmegaBridge`, `RiftModalUi`/`RiftArenaHudUi`/`HudRiftBridge`, `WorldOverlayHudUi` (Meteor, Golden Vein, & Variant Ore HP bars, Sticker-Pop Plaza speech bubbles), & `TutorialUi` |
| `tests/state-modules.test.ts` | 2.626 | **56 Vitest specs**: `GameStateSave`, `PlotUnitsDomain`, Core Chibi Mastery & Fever Tempo Research nodes, `TwinTrialDomain`, `TowerRunDomain`, `OmegaBossDomain`, `RiftDomain` (incl. `mirror-echo` & `overclock-surge`), `LootChestDomain`, `ShopWeatherDomain`, `OfflineEarningsDomain`, `BountiesDomain`, `OverclockDomain`, `FusionDomain`, `DailyLoginDomain`, `PremiumShopData`, `unlockChibisByIds`, Twin/Novel auto-scaling, & W1–W12 scaling ladder |
| `tests/stage-2d.test.ts` | 412 | **14 Vitest specs**: `computePixiResolution`, `PixiAppHost` viewport scaling & `SAFE_STAGE_H`, `ChibiSprite2D` (`setEnchant`, `getEnchantAuraFrameIndex` 14 FPS `4×2` `[0..7]` vs `[2..7]` `blazing`), `getRiftPortalFrameIndex` (`4×2` `12/6 FPS`), 5-ore `OrePit2D`, `WeatherFx2D`, `MineStage2D` 7-mode `IMineStage` contract & `waitUntilReady`/`waitUntilModeReady`, `ShopAltarStage2D` (Plaza bubbles cap/opacity), `FusionStage2D`, `TowerArena2D`, `BossArena2D`, `SkillVfx2D` (`resolveAttackVfxTier`, 7-tier `ATTACK_TIER_VFX_SPECS`, `0.5s` cadence + staggered delays), `PitDomain`, `PitEventsDomain`, & `WorldPalettes` |

### Game Data & State (`src/game/`)

| File | Baris | Ringkasan & Anchor |
|---|---|---|
| `src/game/GameData.ts` | 1.140 | Worlds (`underground`..`singularity` W1–W12, `1K–100Dc`, `WORLD_GRIND_SCALE`, `unlockCost`), `WORLD_UPGRADE_COST_SCALE`, `getWorldUpgradeCostScale`, `getLatestWorldScaleAnchor`, `getUnlockedWorldScaleAnchor`, `getEffectiveChibiBaseDps`, `syncTwinCatalogDpsFromAnchor`, `ORES` `330` (78 Index + 5 weather), `WORLD_MINER_DROP_SCALE`, `WORLD_MINERS` `541`, `PICKAXES` `631` (16 `worldId`-locked W1–W10), `MUTATIONS` `650`, `ENCHANT_DICE_GEM_COST` `662`, `ENCHANTS` `664`, `isHighTierMutation` `730`, `GEM_SHOP_ITEMS` `740` (durasi potion `3m`), `rollMutation` `889`, `getWorldStarterChibiId` `916`, `MAX_CHIBI_STACK` (100), `MAX_ENCHANT_STACK` (50), `CHIBI_SALVAGE_GEMS_BY_RARITY`, `CHIBI_STAR_TIERS`, `STAR_DUP_COSTS_BY_RARITY`, `WORLD_RESONANCE_TIERS`, `computeWorldResonances`, `rollWorldOre`, `rollWorldMiner` |
| `src/game/ChibiCatalog.ts` | 1.128 | `ChibiAnimState`, `ChibiRarity`, `ChibiPoseUrls`, `ChibiDef`, `LEFT_FACING_WALK_IDS` `41`, `LEFT_FACING_ATTACK_IDS` `53`, `CHIBI_FRAME_INDEX` `64`, `CHIBI_CATALOG` `71` (92 chibis: 60 W1–W12 + 5 weather + 6 `fusion` + 7 `limited` + 6 `twin` + 3 `novel` + 3 `omega` + 2 `anomaly`), `getChibiById`, `getChibiFrameUvOffset` |
| `src/game/PitDomain.ts` | 98 | Pure pit constants & damage helpers (`BASE_ORE_HP`, `METEOR_HP_MULT`, `BASE_ORE_RESPAWN_SEC`, `resolveWorldIdFromPalette`, `pickWorldOreForVariant`, `computeMeteorDynamicHp`, `applyNodeDamagePure`) |
| `src/game/StageContract.ts` | 272 | Kontrak UI ↔ Stage 2D (`SceneMode`, `ShopStationId`, `PlotAnchorScreen`, `OreHpScreen`, `ShopStationAnchor`, `ShopChibiBubbleAnchor` w/ `speakerName`/`accentColor`/`opacity`, `AltarPedestalAnchor`, `FusionIngredientAnchor`, `TowerOreBarScreen`, `PlotLabelInfo`, `MineSceneCallbacks`, `IMineStage` w/ `waitUntilReady`, `waitUntilModeReady`, `setTransitionPaused`) |
| `src/game/WorldPalettes.ts` | 195 | `MineWorldPalette`, `DEFAULT_WORLD_PALETTE`, `WORLD_PALETTES` `27` (12 worlds), `STAGE_PEDESTAL_COUNT` (5), `BASE_PIT_NODE_COUNT` (5), `MAX_PIT_NODE_COUNT` (20), `STAGE_CRESCENT_SLOTS`, `ORE_VARIANTS`, `rollOreVariant` |
| `src/game/GameState.ts` | 1.135 | State coordinator & re-exports (`PlotUnitState`, `ResearchLevelsMap`, `SavePayload`, `OfflineEarningsSummary`, `BountyEntry`, `OmegaBattleState`, `OmegaBattleSummary`, `RiftBattleState`, `RiftBattleSummary`, `getChibiUpgradeCostMult`), `subscribe()`/`emit()` w/ `600ms` coalesced `save()` & `flushSave()`, `getBasePlotDps`, `getPermanentPlotDps`, `getPermanentOreDropMult`, `getPermanentOreLuckMult`, `getActivePickaxeSellBonusPct`, `getPermanentOreValueMult`, `getPermanentEffectiveOreSellValue`, `getEffectiveChibiDps`, `chargeOverclock` (`feverChargePct` + Return Rush), domain delegators, Enchant Dice roll, `spendTowerCoins`, `getActivePremiumPassives`, `getActiveOmegaPassives`, `buyPremiumShopItem`, `grantAdGems`, `grantTutorialStarterReward`, `unlockChibisByIds` |
| `src/game/GameMultipliersDomain.ts` | 196 | Pure Index counters & Global Multipliers (`getMaxChestCapacityDomain`, `getActiveOreNodeCountDomain`, `getOreHpScaleDomain`, `getOreValueMultDomain`, `getEffectiveOreSellValueDomain`, `getOreOutputMultDomain`, `getTotalOreDropMultDomain`, `getRespawnSpeedMultDomain`, `getFindChanceBonusDomain`, `getCharacterLuckMultDomain`, `getOreLuckMultDomain`, `getMutationLuckMultDomain`) |
| `src/game/GameStateSave.ts` | 833 | `SAVE_KEY`, `SavePayload`, `SaveableGameState`, `PlotUnitState`, `migrateOreId`, `isValidIndexId`, `createEmptyResearchLevels` (13 trees), `compactHotbarSlots`, `TEAM_PRESET_COUNT`, `serializeSavePayload`, `deserializeSaveJson`, `saveToLocalStorage`, `loadFromLocalStorage` |
| `src/game/PlotUnitsDomain.ts` | 913 | `PlotUnitsContext`, `getChibiUpgradeCostMult`, `createFreshPlotUnit`, `getChibiStarCount`, `starUpUnit`/`autoStarUpAllUnits`, `getActiveWorldResonancesList`, `getActiveEnchantBonuses`, `getActivePickaxeSellBonusPct`, `computePlotUnitStats` (w/ `chibiCritChancePct` & `chibiCritDmgPct`), `computeBasePlotDps`, `computeTotalPlotDps`, `computeDpsBreakdown`, `trimStashedUnits`, `equipChibiOnPlotSlot`, `rollUnitMutation`, `toggleUnitEnchant`, `equipBestUnitsToPlots` |
| `src/game/TwinTrialDomain.ts` | 190 | Post-tutorial 20-minute Twin Tier trial (`TWIN_TRIAL_DURATION_MS`, `TwinTrialState`, `unlockTwinTrialDomain`, `claimTwinTrialDomain`, `syncTwinTrialDomain`, `getPermanentMinerCount`, `getTrialOwnedCount`, `getTwinTrialRemainingSec`) |
| `src/game/OmegaData.ts` | 318 | `OMEGA_BOSS_DEFS` (`Crimson Ronin`, `Obsidian Sovereign`, `Abyssal Leviathan`), `OMEGA_BATTLE_DURATION_SEC = 30`, `OMEGA_KEY_GEM_COST = 50000`, `getOmegaTierProgress`, `awakenCoreCosts`, `computeOmegaScaledBaseDps`, `computeOmegaUpgradeCostScale`, `getOmegaPassiveStarScale`, `getActiveOmegaPassiveBonuses` |
| `src/game/AnomalyData.ts` | 224 | `ANOMALY_CHIBI_DEFS` (`void-asura`, `null-singularity`), `RIFT_BATTLE_DURATION_SEC` (30), `RIFT_MAX_ATTEMPTS_PER_WINDOW` (3), `RIFT_TIER_DEFS` (`1..12`), `getRiftTierProgress`, `getRiftHourlyBossId`, `getAnomalyShardCost`, `RIFT_ANOMALIES` (`overclock-surge` `+30% Squad DMG`, `mirror-echo` `+35% Echo DMG`), `RIFT_PASS_GEM_COST` (`500000`), `RIFT_SHARD_PITY_COST` (`250`), `computeAnomalyScaledBaseDps`, `computeAnomalyUpgradeCostScale`, `getAnomalyPassiveStarScale`, `getActiveAnomalyPassiveBonuses` |
| `src/game/RiftDomain.ts` | 464 | `getRiftWindowSnapshot`, `buyRiftPassDomain`, `startRiftBattleDomain`, `applyRiftSquadStrikeDomain` (passive `mirror-echo` 1.35× + `overclock-surge` 1.3×), `stepRiftBattleTickDomain`, `retreatRiftBattleDomain`, `finishRiftBattleDomain`, `redeemAnomalyChibiDomain` |
| `src/game/OmegaBossDomain.ts` | 342 | `syncOmegaKeysDomain`, `startOmegaBossDomain`, `applyOmegaSquadStrikeDomain`, `stepOmegaBossTickDomain`, `finishOmegaBossDomain`, `retreatOmegaBossDomain`, `unlockOmegaChibiDomain`, `awakenOmegaChibiDomain` |
| `src/game/TowerData.ts` | 818 | `TOWER_MAX_FLOOR` (80), `TOWER_MAX_KEYS` (5), `TOWER_WAVES_PER_FLOOR` (10), `TOWER_ORE_ROCKS_PER_WAVE` (5), `TOWER_BOSS_SHIELD_SHAVE_SEC` (2.5), `TOWER_HP_MULT` (4050), `TOWER_BLESSINGS` (12, auto-battle focused incl. `breaker-click` `+45% Crit DMG`), `TOWER_ANOMALIES` (`weakpoint` `+30% Target DMG`), `rollTowerTwinDropChibiId`, `pickRandomTowerBossChibiId`, `TOWER_MILESTONES` |
| `src/game/TowerRunDomain.ts` | 738 | `TowerRunMeta`, `TowerRunContext`, `syncTowerKeysDomain`, `getTowerEffectiveDpsDomain`, `getTowerSlotStrikeDamageDomain`, `startTowerRunDomain`, `finishTowerRunDomain`, `rerollTowerBlessingsDomain`, `hitTowerBossShieldSweetSpotDomain`, `chooseTowerBlessingDomain`, `stepTowerTickDomain`, `applyTowerTargetDamageDomain`, `quickSweepTowerDomain` |
| `src/game/ResearchData.ts` | 508 | `ResearchTreeId`, `ResearchEffectType` (w/ `chibiCritChancePct`, `chibiCritDmgPct`, `feverChargePct`), `DENSE_ORE_HP_MULT`, `DENSE_ORE_DROP_MULT`, `RESEARCH_TREE_META`, `formatNodeEffectLine`, `getNodeNextCost`, `CORE_NODES` (Col 0: `core-tempo-1` → `core-crit-1` → `core-gems-1` → `core-critdmg-1` → `core-fever-1` → `core-apex-dmg-1`), `RESEARCH_NODES` (Core + W1–W12) |
| `src/game/ResearchWorldNodesData.ts` | 727 | `buildStandardWorldTree`, `UNDERGROUND_NODES`..`SINGULARITY_NODES` (W1–W12) |
| `src/game/ResearchRelicsDomain.ts` | 235 | Research trees & World unlock (`upgradeResearchDomain`, `unlockWorldDomain`, `getActiveResearchBonusDomain`) + Relic Forge (`canCraftRelicDomain`, `craftRelicDomain`, `toggleEquipRelicDomain`, `getRelicBonusDomain`) |
| `src/game/RelicData.ts` | 347 | `MAX_EQUIPPED_RELICS` (3), `RELICS` (16 relics W1–W12 + Weather + Tower), `getRelicById`, `formatRelicEffects` |
| `src/game/FusionData.ts` | 189 | `FUSION_RECIPES` (6 Synchro Fusion), `getFusionRecipeById`, `getFusionRecipeByResultChibiId` |
| `src/game/FusionDomain.ts` | 165 | `getAvailableFusionMinerCount`, `getFusionOreCount`, `canFuseRecipeDomain`, `getReadyFusionCountDomain`, `fuseChibiRecipeDomain`, `getFusionPassiveStarScale`, `getActiveFusionPassiveBonuses` |
| `src/game/DailyLoginData.ts` | 114 | `DAILY_LOGIN_REWARDS` (7 Limited 5★ Chibis), `isNonSellableChibi`, `getDailyLoginLimitedChibiIds`, `getDailyLoginRewardByChibiId` |
| `src/game/DailyLoginDomain.ts` | 101 | `getLocalDateKey`, `getNextDailyLoginDayDomain`, `canClaimDailyLoginDomain`, `getDailyLoginSnapshotDomain`, `claimDailyLoginDomain` |
| `src/game/PremiumShopData.ts` | 255 | `PREMIUM_SHOP_ITEMS` (6 Twins Coins), `NOVEL_SHOP_ITEMS` (3 Novel Gems), `ALL_PREMIUM_SHOP_ITEMS`, `getPremiumShopItemsByRarity`, `computeTwinScaledBaseDps`, `computeTwinUpgradeCostScale`, `getTwinPassiveStarScale`, `getActivePremiumPassiveBonuses`, `buyPremiumShopChibiDomain` |
| `src/game/IndexRewardsDomain.ts` | 393 | `ALL_INDEX_TABS` (19 tabs incl. `novel`), `INDEX_MILESTONES`, `getIndexTabProgressDomain`, `getReadyIndexRewardCountDomain`, `claimIndexRewardDomain`, `getActiveIndexPassiveBonusesDomain` |
| `src/game/TeamPresetsDomain.ts` | 78 | `TEAM_PRESET_COUNT` (3), `createEmptyTeamPresets`, `isTeamPresetPopulated`, `saveTeamPresetDomain`, `applyTeamPresetDomain` |
| `src/game/AchievementsDomain.ts` | 278 | `ACHIEVEMENT_CATEGORIES` (8 × Tier I–V = 40 tiers, `crit_striker` = Chibi Critical Strikes), `CareerStats`, `getReadyAchievementCountDomain`, `claimAchievementTierDomain`, `getAchievementAllDmgBonusDomain` |
| `src/game/LootChestDomain.ts` | 534 | `LootChestContext`, Hotbar 1–9 helpers, `shouldAutoSellOreDomain`, `shouldAutoSalvageMaxedChibiDomain`, `onOreBrokenDomain`, `onMeteorBrokenDomain`, `takeAllFromChestDomain`, `isChestFullBonusReadyDomain`, `sellAllChestOresDomain`, `toggleAutoSellDomain`, `toggleAutoSalvageMaxedChibisDomain` |
| `src/game/ShopWeatherDomain.ts` | 392 | `ShopWeatherContext`, `sellOreDomain`, `sellAllOresDomain`, `sellMinerDomain`, `refreshPickaxeStockIfDueDomain`, `buyPickaxeDomain`, `sellBatchDomain`, `buyGemShopItemDomain`, `useGemPotionDomain`, `isBoostActiveDomain`, `scaleWeatherMultDomain`, `syncWeatherDomain`, `forceWeatherDomain` |
| `src/game/WeatherData.ts` | 187 | `WeatherId`, `WEATHER_DURATION_MS` (3m), `WEATHERS`, `getWeatherById`, `rollWeatherDef` |
| `src/game/OfflineEarningsDomain.ts` | 203 | `OFFLINE_MIN_SEC`, `OFFLINE_MAX_SEC`, `OFFLINE_EFFICIENCY`, `MAX_OFFLINE_ORES_PER_SEC`, `MAX_OFFLINE_GEMS`, `RETURN_RUSH_DURATION_SEC`, `formatOfflineDuration`, `computeOfflineEarningsDomain`, `claimOfflineEarningsDomain` |
| `src/game/BountiesDomain.ts` | 250 | `BOUNTY_SLOT_COUNT` (3), `BountyKind`, `generateBountyEntry`, `ensureBountiesPopulatedDomain`, `recordBountyProgressDomain`, `getReadyBountyCountDomain`, `claimBountyDomain` |
| `src/game/OverclockDomain.ts` | 275 | `OVERCLOCK_DURATION_SEC` (15s), `OVERCLOCK_MAX_DURATION_SEC` (25s), `getOverclockTierBuffs` (Lv.1–3: `chibiDmgMult` + `dropMult`, tanpa `tapMult` & tanpa Encore), `chargeOverclockDomain`, `extendOverclockDomain`, `stepOverclockDomain`, `getOverclockSnapshotDomain` |
| `src/game/PitEventsDomain.ts` | 60 | `PIT_EVENT_DEFS` (`golden_vein`, `crystal_surge`), `rollNextPitEventCooldownSec`, `rollPitEventKind`, `computePitEventBonusGems` |
| `src/game/UpgradeBulkHelper.ts` | 49 | `UpgradeBuyMode` (`'1'\|'10'\|'max'`), `getPlotStatUpgradeCost`, `computeBulkUpgradePlan` |
| `src/game/GameSettings.ts` | 152 | `GameSettings` (`mam_settings_v1`, default `graphicsQuality: 'low'`, `fpsCap: 60`, `cameraLocked`), `GRAPHICS_PRESETS`, `normalizeGameSettings`, `gameSettings` |
| `src/game/NumberFormat.ts` | 45 | `fmtShort`, `fmtMoney`, `fmtInt`, `fmtPct` |
| `src/game/AssetUrl.ts` | 11 | `assetUrl` (resolusi URL aset `public/` terhadap `BASE_URL` `./`) |

### UI HUD, Modals & CSS (`src/ui/`, `src/styles/`)

| File | Baris | Ringkasan & Anchor |
|---|---|---|
| `src/ui/GameHud.ts` | 793 | Thin UI coordinator: `activeModal`, `sceneMode`, `inspectedSlot`, `adPaused`, `setTransitionPaused`, `updateViewportScale`, `Shop`/`Upgrades`/`Index` rails, inline Currency+Controls top-right (`Altar`/`Fusion`), toast stack, tutorial gate, `syncOverclockHudLive`, `updateFusionAnchors`, `updateFps`, `setOnModalVisibilityChange`, `spawnLootVacuum`, `setFusionRevealHold`, Tower/Omega/Rift bridges & cutscene hooks |
| `src/ui/LoadingScreenUi.ts` | 212 | Pre-render & mode-transition loading overlay controller (`LoadingScreenController` w/ `reopen`, monotonic `clampLoadingProgress`, `getModeLoadingLabels`, `waitForDocumentFonts`, `waitForRenderedHudImages`, `waitForAnimationFrames`) |
| `src/ui/HudWiring.ts` | 546 | `createHudSubModules` (`HudFusionOps` w/ `ingredientLabels`) & `mountHudRuntimeListeners` (tutorial click/keydown shortcuts, `250ms` mine coalescer, resize viewport sync, `1000ms`/`100ms` ticks) |
| `src/ui/HudActionRouter.ts` | 532 | `renderActiveModalHtml`, `buildHudCoordinatorActions`, `updateHudCurrencyAndBadges`, `stepHudSlowTick`, `stepHudFastTick`, `syncHudLiveSubView`, `bindHudRootEvents` |
| `src/ui/HudChromeRenderer.ts` | 450 | `renderAudioControlsHtml`, `renderCurrencyRailHtml` (w/ `inlineControlsHtml`), `renderMineQuickButtonsHtml`, `renderMineChromeHtml`, `renderFeverScreenFxHtml` (Lv.1–3 w/ `HYPER FEVER LV.3!`), `syncFeverScreenFxDom`, `applyHudViewportScale`, `updateFpsBadgeDom` |
| `src/ui/HudTowerBridge.ts` | 175 | Tower auto-battle HUD bridge (`TowerSceneOps`, `syncTowerSceneVisual`, `handleTowerFighterStrike`) |
| `src/ui/HudOmegaBridge.ts` | 111 | Omega Boss 30s DPS check bridge (`startOmegaBattle`, `handleOmegaFighterStrike`, `stepTick`, `retreatOmegaBattle`, `returnToHub`) |
| `src/ui/HudRiftBridge.ts` | 111 | Rift Boss 30s DPS check bridge (`startRiftBattle`, `handleRiftFighterStrike`, `stepTick`, `retreatRiftBattle`, `returnToHub`) |
| `src/ui/HudShared.ts` | 653 | `chibiPortraitHtml`, `ModalKind`/`ModalThemeId`/`InvTab`/`PlotDropOps`, `rarityCardClasses`, `renderRarityBadgeHtml`, `renderMutationBadgeHtml`, `rarityVars`, `applyInspectRing`, `classifyToast`, `renderToastBannerHtml`, `TW_TOAST_STACK*`, `formatCountdownTimer`, `refreshPotionTimersInDom`, `captureRootScrolls`/`restoreRootScrolls`, `TW_*` constants (incl. `TW_INSPECT_ARROW`, `TW_INSPECT_TAB`, `TW_STAT_CARD`, `TW_STAT_BTN`, `TW_STRIP_CARD` untuk 2-col `PlotInspectUi`), `renderModalShell`, `shouldDismissModalBackdrop`, `renderInspectorPanel`, `buildEnchantHoverCardHtml`, `bindEnchantHoverInspector` |
| `src/ui/HudIcons.ts` | 440 | SVG & 2D art icon helpers (`HUD_ICONS`, `hudIconHtml`, `weatherIconHtml`, `towerIconHtml`, `riftShardIconHtml`, `omegaCrestIconHtml`, `bossKeyIconHtml`, `spireCoinIconHtml`, `towerBlessingIconHtml`, `pickaxeIconHtml`, `gemPotionIconHtml`, `enchantAuraIconHtml`, `enchantDiceIconHtml`, `researchIconHtml`) |
| `src/ui/LootVacuumFx.ts` | 286 | `spawnLootVacuumParticles`, `getLootVacuumBurstPlan`, `bounceHudPill`, `rollHudCurrencyValue`, `triggerPerfectStrikeFlash` |
| `src/ui/WeatherDpsHudUi.ts` | 724 | Weather widget, Forecast + Meteor popover, Auto Meteor toggle, `buildWorldSynergyBadgesHtml`, Active Potions + Return Rush dock, DPS pill + Breakdown popover (`totalPlotDps`), Overclock Fever Tier 1–3 gauge (`x DMG` + `+X% ORE` + timer countdown) |
| `src/ui/HotbarHudUi.ts` | 413 | Tactical Chibi-only Hotbar Dock (`1–9`, `TRIAL` badge), outside-click clear, & pointer drag-and-drop |
| `src/ui/AltarShopHudUi.ts` | 500 | `renderShopWorldHudHtml`, `renderAltarStripCardsHtml` (`2×5` Enchant Collection cards w/ `x{qty}` corner pills), `renderAltarHud` (gold-framed right parchment Altar panel, Dice bar, `ROLL` + `Auto Roll`), `triggerSingleEnchantRoll` |
| `src/ui/FusionHudUi.ts` | 499 | `renderAltarChoiceModal` & `renderFusionWorldHud` (gold-framed right parchment `CHIBI FUSION` panel: `2×3` Recipe Cards, `Requirements` strip, Gem cost pill, violet `FUSE CHIBI` CTA, in-panel Reveal) |
| `src/ui/WorldOverlayHudUi.ts` | 953 | Floating `document.body` layers (`plotOverlayLayer` hanya rarity badge di atas Chibi tanpa Ult bar, `oreBarLayer`, `dmgPopupLayer` w/ `dmgNodePool`, `shopOverlayLayer` `z-[16]` / `shopBubbleLayer` `z-[17]`), `buildPlotLabelPayload`, `buildMineOreBarsHtml` (Meteor, Golden Vein / Crystal Surge, & variant `common`/`vein`/`geode` bars), `buildTowerOreBarsHtml`, `buildShopChibiBubblesHtml` + per-ID bubble diffing & `transform:translate(-50%,-100%)`, `buildAltarAnchorsHtml`, `buildFusionAnchorsHtml` |
| `src/ui/IndexModalUi.ts` | 676 | `IndexModalUi`: `X/175 Found`, Left Collection Sidebar (W1–W12 + Special Tiers), 19 tabs, `.mam-index-maxed-stamp`, `is-holo-foil` |
| `src/ui/IndexInspectorUi.ts` | 412 | Extracted Index inspector & Chibi 4-pose `Review` `<dialog>` (`buildInspectorHtml`, `openChibiReviewDialog`, `closeReviewDialog`) |
| `src/ui/InventoryModalUi.ts` | 678 | `InventoryModalUi`: Equip Best, Auto Star-Up, Star-Up, Search, `T1`–`T3` Team Presets, Hotbar-first ordered Chibis (`sortInventoryMiners`), `TRIAL` badge, Ore inspect-only |
| `src/ui/ChestModalUi.ts` | 255 | `ChestModalUi`: Auto-Sell rarity pills, **`5★ Chibis → Gems`** Auto-Salvage toggle (`Max 100/Chibi`), Ore lock, capacity bar, Take All / Sell Ores +35% |
| `src/ui/ForgeModalUi.ts` | 450 | `ForgeModalUi`: Relic Forge (3 equipped slots, 16-relic grid, `renderForgeInspector`, `renderOreSourcePopup`) |
| `src/ui/SettingsModalUi.ts` | 217 | Graphics Quality `Low`/`Medium`/`High`, BGM/SFX sliders, Mute All, Damage Popups toggle, `30 FPS` Battery Saver (`toggle-fps-cap`) |
| `src/ui/OfflineModalUi.ts` | 165 | Welcome Back modal, offline summary, 10m Return Rush card, Claim & 2x Ad Claim |
| `src/ui/BountiesModalUi.ts` | 113 | Mining Bounties modal (3 rotating contracts, progress bars, Claim & auto-refill) |
| `src/ui/AchievementsModalUi.ts` | 240 | 2-tab Achievements (Tier I–V Medal Frames) & Career Stats modal (`Critical Strikes Landed`) |
| `src/ui/DailyLoginModalUi.ts` | 152 | 7-Day Daily Login modal (Day 1–7 cards + Day 7 Apex finale, Claim CTA) |
| `src/ui/ShopModalsUi.ts` | 920 | `ShopModalsUi`: Pickaxe Shop, Gem Shop (11 Potions, grid 3-kolom rapi), Sell Shop, & Premium Shop (`Twin` Coins + `Novel` Gems, memicu `TwinSummonCutsceneController`) |
| `src/ui/CutsceneBackdrop2D.ts` | 162 | `CutsceneBackdrop2D`: PixiJS 2D/Canvas animated backdrop helper untuk fullscreen gacha/forge cutscenes (`TwinSummonCutscene` & `OmegaForgeCutscene`) |
| `src/ui/TwinSummonCutscene.ts` | 420 | `TwinSummonCutsceneController`: Fullscreen (`z-[70]`) Cyber-Prism / Binary Star 2D cutscene saat beli Chibi `TWIN` / `NOVEL` (`CutsceneBackdrop2D`) |
| `src/ui/TwinTrialModalUi.ts` | 230 | `TwinTrialModalUi`: Modal pemilih 1 dari 6 Twin Chibi (`20:00` Read-Only Free Trial pasca-tutorial) & status countdown aktif |
| `src/ui/RiftModalUi.ts` | 282 | `RiftModalUi`: 2-column Chibi Inspector + `:00–:15` Hourly Dimensional Rift Hub, `3/3` Attempts, ANOMALY roster, Tier 1–12 Ladder, `500K` Force Open, `250`/`500`-Shard Pity Claim |
| `src/ui/RiftArenaHudUi.ts` | 263 | `RiftArenaHudUi`: 30s Rift Boss Auto-Battle HUD (`30.0s` timer, segmented `T1..T12` Damage Meter, Summary Popup) |
| `src/ui/TowerUi.ts` | 577 | `TowerUi`: Gem Tower Hub modal (`renderTowerHubModal`, Floor 80 Tamat, Floor 1 Start & Milestones, Anomalies, Quick Sweep, 4-pip Dice Pity, 3-kolom Combat Readiness) |
| `src/ui/TowerArenaHudUi.ts` | 611 | Battle Tower Auto-Battle HUD (10-tick HP bar, `.mam-battle-dock` 6-kolom, Blessing Overlay, `Exit Tower`, live Wave updates) |
| `src/ui/OmegaBossModalUi.ts` | 503 | Omega Duel Sanctum Hub (Boss tabs + `50K` Keys, shared `Omega Core`, Tier 1–5 target & Core ladder, `30s` battle CTA, Forge panel -> `OmegaForgeCutsceneController`) |
| `src/ui/OmegaForgeCutscene.ts` | 366 | `OmegaForgeCutsceneController`: Fullscreen (`z-[70]`) Singularity Vortex + Impact Frame + Reveal 2D cutscene (`CutsceneBackdrop2D`) |
| `src/ui/OmegaArenaHudUi.ts` | 271 | Omega 30s DPS Check Auto-Battle HUD (`30.0s` timer, segmented `T1..T5` Damage Meter, Summary Popup) |
| `src/ui/OmegaBattleIcons.ts` | 146 | `omegaBattleIconHtml`: 13 sculpted Raid Boss combat SVGs |
| `src/ui/TutorialUi.ts` | 795 | 5-stage 11-step streamlined FTUE (`pose.webp`, spotlight dimmer, auto-close hooks, `canInteractWith3DTarget` guard, Starter Bonus) |
| `src/ui/UpgradesWorldsUi.ts` | 552 | `UpgradesWorldsUi`: Research/Upgrades tree (`Core` + W1–W12) & delegasi World Teleport ke `WorldsModalUi` |
| `src/ui/WorldsModalUi.ts` | 364 | World Teleport full-banner modal (`public/worlds/*.webp`, `i` World Synergy Combo overlay) |
| `src/ui/PlotInspectUi.ts` | 852 | `PlotInspectUi`: 2-column **Chibi Upgrade** layout (`Top Bar` Exit/Title + Gems/Cash; `Left Showcase` nama/star/rarity/mutasi/level, `<`/`>`, sprite Chibi + `.mam-inspect-aura-sheet` 14 FPS tanpa podium lingkaran, card bawah `DMG`/`Worth` + `Pick Up from Plot`; `Right Inspector Panel` 4 tab `Pickaxe`/`Stats`/`Mutation`/`Enchants`, `Active Buffs & Passives`, 4-col Pickaxe Grid, Stats `×1/×10/MAX`, Mutation Grid + Auto-Roll `Frozen+`, & Enchant Grid + Hover Inspector) |
| `src/styles/global.css` | 282 | Tailwind v4 entry (`@import "tailwindcss";`) + `Rubik`/`Fredoka`, native OS `cursor: pointer`, `@keyframes mamPlazaBubblePop` (`.mam-plaza-bubble`), base FX |
| `src/styles/hud.css` | 8 | Entry stylesheet mengimpor 8 partial CSS Sticker-Pop Deluxe di bawah ini |
| `src/styles/hud-base.css` | 708 | Base tokens Warm Cream, modal shell, `.mam-pill*`, `.rarity-*`, `.mam-dmg-stroke*`, `.mam-shop-badge-card` hover lift & station glow, `.mam-no-scrollbar`, `content-visibility: auto` |
| `src/styles/hud-rarity.css` | 646 | Rarity badges (`.mam-rarity-badge`), `.mam-mut-badge`, `.is-holo-foil`, `body.mam-quality-low` & `@media (pointer: coarse)` filter/animation disable |
| `src/styles/hud-fx.css` | 533 | Fever FX strip, `.mam-vacuum-orb`, `.is-hud-bounce`, toasts, & **14 FPS `4×2` `.mam-inspect-aura-sheet`** (`mamEnchantSheetLoop` / `mamEnchantSheetBlazing`) |
| `src/styles/hud-modals.css` | 632 | Layout modal, wing rails, inspector wells, & grid kartu |
| `src/styles/hud-hotbar.css` | 631 | Tactical Hotbar Dock (`1–9`), keycaps, drag/selection states, `@keyframes mamDmgFloat`/`mamCritFloat` |
| `src/styles/hud-widgets.css` | 553 | Weather widget, DPS breakdown, Overclock Fever gauge, FTUE tutorial |
| `src/styles/hud-battle.css` | 414 | Battle Tower & Omega/Rift Raid Boss HUD, 10-tick HP bar, **Mine Pit Ore/Vein/Meteor Plaques & Tracks (`.mam-ore-plaque`, `.mam-ore-track`, `.mam-ore-fill-stripes`, `.mam-ore-gloss`, `.mam-ore-ticks`)** |
| `src/styles/hud-fever.css` | 602 | Overclock Fever screen edge FX, mini pill burst banner (`LV.1`..`LV.3`), & speedlines |

### 2D Stage & PixiJS v8 Renderers (`src/game2d/`)

| File | Baris | Ringkasan & Anchor |
|---|---|---|
| `src/game2d/PixiAppHost.ts` | 345 | PixiJS v8 renderer host (`VIRTUAL_STAGE_W = 1280`, `VIRTUAL_STAGE_H = 720`, `SAFE_STAGE_H = 515`, `computePixiResolution`, `StageViewportTransform`, `syncViewportLayout`, `whenInitialized`, `waitForFrames`, `waitForBackdropReady`, `worldToScreen`, `screenToWorld`, `worldLayer`, `setFpsCap`, `setPageHidden`, `destroy()`) |
| `src/game2d/MineStage2D.ts` | 1.535 | Main 2D stage controller (`IMineStage`): 7 mode (`mine`/`shop`/`altar`/`fusion`/`tower`/`omega`/`rift`), `12` illustrated world backgrounds (`public/stages/w1..w12.webp`, `pit: { centerX: 837, centerY: 396 }`) + `shop_plaza.jpg` + `altar_sanctuary.jpg` + `tower_arena.jpg` + `omega_arena.jpg` + `rift_arena.jpg`, 2-2-1 `PEDESTAL_POSITIONS`, Cargo Pod & animated 4×2 Rift Gate (`getRiftPortalFrameIndex`, `riftPortalSprite`), 5-ore `preferredNodeIndex` + staggered `0.5s` Chibi body-center laser strikes, lazy `ShopAltarStage2D`/`FusionStage2D`/`TowerArena2D`/`BossArena2D`, `waitUntilReady`/`waitUntilModeReady`/`setTransitionPaused`, `setMode`, `setWeather`, `setWorldState`, `syncTowerWave`, `setOmegaBossConfig`, `setRiftBossConfig`, `triggerEnchantSpin`, `focusPlot`, `syncPlotUnitStats`, `syncPlotEnchant`, `syncPlotMiners`, `setPlotChibi`, `setOverclockActive` |
| `src/game2d/ChibiSprite2D.ts` | 376 | 2D PixiJS v8 Chibi sprite + **14 FPS 4×2 Enchant Aura Sprite Sheet** (`ENCHANT_AURA_COLS = 4`, `ENCHANT_AURA_ROWS = 2`, `ENCHANT_AURA_FPS = 14`, `ENCHANT_AURA_SIZE_RATIO = 1.62`, `getEnchantAuraFrameIndex`, `loadEnchantAuraFrames` cached per `enchantId`, `stageGroup` child tunggal di `root` berisi `auraSprite` di belakang `animGroup`, dual-sprite `idle`/`attack` cross-fade, `whenReady`, `setEnchant`, `getEnchantId`, `triggerAttackSwing`, `update`, `destroy`) |
| `src/game2d/OrePit2D.ts` | 563 | 2D Ore Basin controller (`PIT_CENTER_X = 855`, `PIT_CENTER_Y = 385`, `PIT_NODE_COUNT = 5`, `PIT_NODE_OFFSETS` quincunx 2-1-2): 5 ore aktif serentak + respawn independen, anti-duplikat per-slot, `preferredNodeIndex`, `waitForLoadedArt`, Weather Meteor, Pit Events (`golden_vein`/`crystal_surge`), hit center `node.y - 0.36 * artSize`, `getAliveOreBars` |
| `src/game2d/ArenaSquad2D.ts` | 200 | Shared 2D auto-battle squad controller (`ARENA_SQUAD_POSITIONS` / custom `ArenaSquadSlotPos[]`) untuk Tower, Omega, dan Rift: `syncFighters` (meneruskan `cfg.enchantId` ke `ChibiSprite2D.setEnchant`), `whenReady`, `resetCooldowns`, `update` (`0.5s` staggered strike interval + overshoot preserve, meneruskan `rarity` & titik tengah badan `(x, y - 0.5h)` ke `onStrike`), `getPlotAnchors` |
| `src/game2d/BossArena2D.ts` | 176 | Shared 2D auto-battle Boss Arena untuk mode `omega` (`public/stages/omega_arena.jpg`, `OMEGA_SQUAD_POSITIONS`, `OMEGA_BOSS_POS`) & `rift` (`public/stages/rift_arena.jpg`, `RIFT_SQUAD_POSITIONS`, `RIFT_BOSS_POS` tanpa lingkaran bawah boss) (`ArenaSquad2D`, Boss sprite, `vfx.spawnTierAttack` laser+impact per tier, `whenReady`, `setOmegaBossId`, `setRiftBossConfig`, `setBattleActive`, `triggerBossHit`, `update`) |
| `src/game2d/TowerArena2D.ts` | 347 | Battle Tower 2D Auto-Battle Arena (`public/stages/tower_arena.jpg`): 5 pad rune kiri (`TOWER_SQUAD_POSITIONS`), 5 wave ores + Shield Boss di lingkaran rune kanan (`WAVE_ORE_POSITIONS`, `BOSS_POS`), Aegis hex-cage barrier visual (`bossShieldGfx`), `vfx.spawnTierAttack` laser+impact per tier, `whenReady`, `syncWaveState`, `getOreBars`, `getPlotAnchors` |
| `src/game2d/ShopAltarStage2D.ts` | 684 | Illustrated Cavern Sanctuary Plaza (`public/stages/shop_plaza.jpg`) & Enchant Altar Sanctuary (`public/stages/altar_sanctuary.jpg`): 8 interactive station hitboxes (`omega-left`/`tower`/`omega-right`, `sell`/`altar`/`gems`, `pickaxe`/`forge`), plaza walkers (`syncPlazaMiners`, max 2 concurrent anti-overlap bubbles + speaker/fade opacity), UI-Kit Golden Zodiac Wheel (`altar_wheel.webp` + `altar_needle.webp`, 10 measured socket `ALTAR_WHEEL_SOCKET_OFFSETS`, winning ray `altarGlowGfx`) + `triggerSpin`, `whenReady`, `getShopAnchors`, `getShopBubbleAnchors`, `getAltarAnchors` |
| `src/game2d/FusionStage2D.ts` | 278 | Celestial Synchro Fusion Showcase (`public/stages/altar_sanctuary.jpg`): preview Chibi berpusat di `(338, 398)` tanpa lingkaran bawah, diamond/polygon energy beams (`conduitsGfx`) & emerald/crimson ingredient orbs, `syncRecipe`, `triggerFusionAnimation`, `setFusionRevealHold`, `whenReady`, `getFusionAnchors`, `isAnimating`, `update` |
| `src/game2d/SkillVfx2D.ts` | 463 | Pooled 7-tier Mini Laser + 4×2 Impact Sprite VFX (`AttackVfxTier`: `basic`/`arcane`/`fusion`/`twin`/`novel`/`anomaly`/`omega`, `ATTACK_TIER_VFX_SPECS`, `resolveAttackVfxTier`, `preloadTierAttackVfx`, `spawnTierAttack`, `parseVfxColor`, `CHIBI_ATTACK_INTERVAL_SEC = 0.5`, `CHIBI_ATTACK_STAGGER_STEP_SEC = 0.1`, `computeStaggeredAttackInterval`, `computeInitialAttackDelay`) |
| `src/game2d/WeatherFx2D.ts` | 143 | 2D weather rain/snow/void/celestial & Overclock Fever ambient particle overlay (`setWeather`, `setFeverTier`, `setQualityScale`, `update`) |
| `src/game2d/ProceduralTextures2D.ts` | 371 | Cached Canvas→PixiJS `Texture` builders (`getGlowDiscTexture`, `getGodRayTexture`, `getVignetteTexture`, `getWorldSkyTexture`, `getStoneDeckTexture`, `getCyberGridDeckTexture`, `getCraterSocketBackTexture`, `getCraterSocketFrontTexture`, `getRiftPortalGateTexture`) |
| `src/game2d/SpriteAssetBank.ts` | 168 | PixiJS v8 `Assets` texture & sprite-sheet loader/cache (`getSpriteFootAnchorY`, `getCachedSpriteTexture`, `loadCrispSpriteTexture`, `preloadSpriteTextures`, `getCachedSpriteSheetFrames`, `loadSpriteSheetFrames`) |

### Assets (`public/`)

| Folder | Jumlah File | Isi |
|---|---|---|
| `public/audio/` | 29 | CC0 BGM (`bgm/bgm-{mine,shop,tower,boss}.mp3`), 24 SFX (`sfx/*.ogg\|wav\|mp3`), `LICENSE.txt` |
| `public/badges/` | 4 | Static lightweight tier crest emblems (`twin.svg`, `novel.svg`, `omega.svg`, `anomaly.svg`) |
| `public/chibi/` | 368 | 92 chibis × 4 poses (`attack`, `idle`, `pose`, `walk` `.webp` RGBA 300px) |
| `public/enchants/` | 23 | 10 fantasy aura icons (`blazing`..`spellbound`), `enchant_dice.webp`, UI-Kit spinner (`altar_wheel.webp`, `altar_needle.webp`), & `auras/*.webp` (10 × 1536×768 RGBA 4×2 animated aura sprite sheets) |
| `public/hud/` | 21 | HUD & modal art icons (`shops`..`lock`, incl. `rift_shard.webp`, `tower_boss.webp`, `game_banner.webp`, & 4×2 Rift Portal `rift_portal_{active,inactive}.webp`) |
| `public/meteors/` | 5 | Weather Meteor sprites (`light_rain`, `snow_rain`, `bloodmoon`, `void`, `celestial`) |
| `public/models/` | 1 | Legacy `.glb` (`survival/barrel.glb`) |
| `public/ores/` | 83 | 78 W1–W12 ores (`underground`..`singularity`) + 5 weather-limited ores |
| `public/pickaxes/` | 16 | Pickaxe art icons (`starter`..`elysiumcrest`, W1–W10) |
| `public/potions/` | 11 | Potion art icons (`ore-elixir-1`..`mutation-luck-1`, `midas-elixir-1`..`midas-elixir-3`) |
| `public/relics/` | 16 | Relic Forge 384×384 icons (`miner_lantern`..`eclipse_nightmare_core`) |
| `public/research/` | 13 | Research Node 256×256 icons (`chibi_power`, `respawn_speed`, `crack`, `world_mastery`, dll.) |
| `public/stages/` | 17 | Illustrated 2D stage backdrops: W1–W12 (`w1_underground.webp`..`w12_singularity.webp`), Cavern Plaza (`shop_plaza.jpg`), Celestial Sanctuary (`altar_sanctuary.jpg`), Battle Tower (`tower_arena.jpg`), Omega Arena (`omega_arena.jpg`), & Dimensional Rift (`rift_arena.jpg`) |
| `public/vfx/` | 8 | Combat VFX atlases (`attacks/{basic_slash,arcane_crystal,fusion,twin,novel,anomaly,omega}.webp` 4×2 1280×720/1024×576 + `attacks/tier_lasers.webp` 1×7 1024×896) |
| `public/weathers/` | 5 | Weather emblem icons (`light_rain`..`celestial`) |
| `public/worlds/` | 12 | World teleport banner WebPs (`underground`..`singularity`) |

---

## 3. QUICK TARGET LOOKUP (Edit Cepat)

| Tugas / Area | File & Simbol |
|---|---|
| Ore, Miner (`Exotic`/`Secret`), Star-Up, World Resonance & Unlocked-World Cap | `src/game/GameData.ts` (`ORES`, `WORLD_MINERS`, `CHIBI_STAR_TIERS`, `WORLD_RESONANCE_TIERS`, `computeWorldResonances`, `getLatestWorldScaleAnchor`, `getUnlockedWorldScaleAnchor`, `getEffectiveChibiBaseDps`, `getWorldStarterChibiId`, `getWorldUpgradeCostScale`) |
| Chibi Catalog, Facing Flags & 4-Pose Sprites | `src/game/ChibiCatalog.ts` (`CHIBI_CATALOG`, `LEFT_FACING_WALK_IDS`, `LEFT_FACING_ATTACK_IDS`), `public/chibi/<id>/*.webp` |
| Research Tree Nodes, Core Mastery (`core-tempo-1`..`core-apex-dmg-1`) & `denseOreScale` | `src/game/ResearchData.ts` (`CORE_NODES`, `RESEARCH_NODES`, `DENSE_ORE_HP_MULT`, `getNodeNextCost`), `src/game/ResearchWorldNodesData.ts` |
| Gem Tower Scaling, Anomalies, Blessings, Milestones | `src/game/TowerData.ts` (`getTowerFloorDef`, `TOWER_BLESSINGS`, `TOWER_MILESTONES`) |
| Weather Config, Probabilities & Multipliers | `src/game/WeatherData.ts` (`WEATHERS`, `WEATHER_DURATION_MS`, `rollWeatherDef`) |
| State Facade, Research, Relics & Global Multipliers | `src/game/GameState.ts`, `src/game/GameMultipliersDomain.ts`, `src/game/ResearchRelicsDomain.ts`, `src/game/NumberFormat.ts`, `src/game/AssetUrl.ts` |
| Save/Load Migration, Plot Units, Enchants & Tower Combat | `src/game/GameStateSave.ts`, `PlotUnitsDomain.ts`, `TowerRunDomain.ts`, `LootChestDomain.ts`, `ShopWeatherDomain.ts` |
| Loading Screen & Transisi Semua Arena/World | `index.html` (`#mamLoadingScreen`), `src/ui/LoadingScreenUi.ts` (`LoadingScreenController`, `reopen`), `src/main.ts` (`beginStageTransition`), `src/game2d/MineStage2D.ts` (`waitUntilModeReady`) |
| HUD Coordinator, Chrome, Router, Loot Vacuum & Icons | `src/ui/GameHud.ts`, `HudWiring.ts`, `HudTowerBridge.ts`, `HudActionRouter.ts`, `HudChromeRenderer.ts`, `LootVacuumFx.ts`, `HudIcons.ts` |
| Weather HUD, Synergy Badges, DPS Breakdown & Overclock Fever | `src/ui/WeatherDpsHudUi.ts`, `src/ui/HudChromeRenderer.ts`, `src/game/OverclockDomain.ts` |
| Hotbar 1–9, Bag Toggle & Plot Drag-and-Drop | `src/ui/HotbarHudUi.ts` |
| Shop Plaza Dock, Enchant Altar Strip & Hover Inspector | `src/ui/AltarShopHudUi.ts`, `src/ui/HudShared.ts` (`buildEnchantHoverCardHtml`, `bindEnchantHoverInspector`) |
| 2D World Overlays (Ore, Vein, Meteor HP Bars, Plaza Bubbles, Popups, Plot Labels) | `src/ui/WorldOverlayHudUi.ts`, `src/styles/hud-battle.css` (`.mam-ore-*`), `src/styles/global.css` (`.mam-plaza-bubble`) |
| Settings, Offline + Return Rush, Bounties & Achievements | `src/game/GameSettings.ts`, `SettingsModalUi.ts`, `OfflineEarningsDomain.ts`, `OfflineModalUi.ts`, `BountiesDomain.ts`, `BountiesModalUi.ts`, `AchievementsDomain.ts`, `AchievementsModalUi.ts` |
| 5-Stage 11-Step FTUE Tutorial, Dimmer & Starter Bonus | `src/ui/TutorialUi.ts`, `src/ui/GameHud.ts`, `src/styles/hud-widgets.css`, `src/game/GameState.ts` (`grantTutorialStarterReward`) |
| Post-Tutorial 20m Twin Chibi Trial | `src/game/TwinTrialDomain.ts`, `src/ui/TwinTrialModalUi.ts`, `HudChromeRenderer.ts` (`open-twin-trial`), `PlotInspectUi.ts`, `InventoryModalUi.ts`, `HotbarHudUi.ts` |
| Shared Modal/Inspector Shell & Backdrop Guard | `src/ui/HudShared.ts` (`renderModalShell`, `renderInspectorPanel`, `shouldDismissModalBackdrop`, `TW_*`) |
| Pickaxe (`worldId`-locked)/Gem/Sell/Premium Shop (`TWIN` & `NOVEL` + 2D Cutscene) | `src/ui/ShopModalsUi.ts`, `TwinSummonCutscene.ts`, `CutsceneBackdrop2D.ts`, `src/game/GameData.ts` (`PICKAXES`), `src/game/ShopWeatherDomain.ts` (`buyPickaxeDomain`), `src/game/PremiumShopData.ts`, `DailyLoginData.ts` (`isNonSellableChibi`), `public/badges/{twin,novel}.svg` |
| Gem Tower Hub Modal, 2D Arena HUD & Blessings | `src/ui/TowerUi.ts`, `src/ui/TowerArenaHudUi.ts`, `src/game2d/TowerArena2D.ts` |
| Omega Duel Sanctum (Bosses, 5 Tiers, Forge Cutscene, 2D Arena) | `src/game/OmegaData.ts`, `OmegaBossDomain.ts`, `src/ui/OmegaBossModalUi.ts`, `OmegaForgeCutscene.ts`, `CutsceneBackdrop2D.ts`, `OmegaArenaHudUi.ts`, `OmegaBattleIcons.ts`, `HudOmegaBridge.ts`, `src/game2d/BossArena2D.ts`, `public/badges/omega.svg` |
| Tier ANOMALY & Rift Boss Battle (`:00–:15`, 30s DPS Check, Tier 1–12) | `src/game/AnomalyData.ts` (`RIFT_TIER_DEFS`, `getRiftTierProgress`), `RiftDomain.ts`, `src/ui/{RiftModalUi,RiftArenaHudUi,HudRiftBridge}.ts`, `src/game2d/{MineStage2D,BossArena2D}.ts`, `public/badges/anomaly.svg`, `public/hud/{rift_shard,rift_portal_active,rift_portal_inactive}.webp` |
| Relic Forge (16 Relics, 3 Slot, Ore Source Pop-up) | `src/game/RelicData.ts`, `src/ui/ForgeModalUi.ts`, `public/relics/*.webp` |
| Index (19 Tabs, 175 Entries), Inventory + Presets & Chest | `src/game/IndexRewardsDomain.ts`, `TeamPresetsDomain.ts`, `src/ui/IndexModalUi.ts`, `IndexInspectorUi.ts`, `InventoryModalUi.ts`, `ChestModalUi.ts` |
| 7-Day Daily Login (`limited` 5★ Chibis) | `src/game/DailyLoginData.ts`, `DailyLoginDomain.ts`, `src/ui/DailyLoginModalUi.ts` |
| 2D Chibi Fusion Stage & Recipes | `src/game/FusionData.ts`, `FusionDomain.ts`, `src/ui/FusionHudUi.ts`, `src/game2d/FusionStage2D.ts` |
| Research Tree & World Teleport Banner Modal | `src/ui/UpgradesWorldsUi.ts`, `src/ui/WorldsModalUi.ts` |
| Chibi Upgrade (`PlotInspectUi`), `Active Buffs`, Grids, Bulk Upgrades & Mutation Guard | `src/ui/PlotInspectUi.ts`, `src/game/UpgradeBulkHelper.ts`, `src/game/PlotUnitsDomain.ts`, `src/styles/hud-fx.css` (`.mam-inspect-aura-sheet`) |
| 5-Ore Pit Math, Staggered `0.5s` Combat & Pit Events | `src/game2d/MineStage2D.ts`, `OrePit2D.ts`, `src/game/PitDomain.ts`, `PitEventsDomain.ts` |
| Modal/HUD CSS & Responsive Breakpoints | `src/styles/hud.css` (`hud-{base,rarity,fx,modals,hotbar,widgets,battle,fever}.css`), `src/ui/HudShared.ts` |
| Audio (BGM, Musical Combo Scale, Synth SFX, Mute) | `src/audio/AudioManager.ts`, `public/audio/` |
| 2D PixiJS Stage, 5-Ore Pit, Sanctuaries, Boss Arenas, Tier VFX & 14 FPS Auras | `src/game2d/{PixiAppHost,MineStage2D,ChibiSprite2D,OrePit2D,ArenaSquad2D,BossArena2D,TowerArena2D,ShopAltarStage2D,FusionStage2D,SkillVfx2D,WeatherFx2D,ProceduralTextures2D,SpriteAssetBank}.ts`, `public/stages/*.{webp,jpg}`, `public/enchants/altar_{wheel,needle}.webp`, `public/enchants/auras/*.webp`, `public/vfx/attacks/*.webp` |
| CrazyGames SDK v3, Rules & Skills | `src/sdk/crazygames.ts`, `.agent/rules/threejs-ts-standards.md`, `.agent/skills/{crazygames-sdk-v3,ui-hud-design,procedural-3d-assets}/SKILL.md` |

---

## 4. RILIS & DEPLOY

- **GitHub Pages**: auto-deploy via `.github/workflows/deploy.yml` setiap push ke `main` (test + Vite build + deploy). Hash assets Pages = build commit pushed terakhir.
- **CrazyGames**: upload **MANUAL** lewat developer dashboard (tidak auto-deploy). Folder build lokal: `Downloads/my_pixel_mine_cg_build` (nama folder legacy sengaja dipertahankan) — mirror persis `dist/`. Tiap update: copy `dist/.` ke folder tersebut lalu prune file `assets/*` hash lama yang tidak ada di `dist/assets`. Status sinkronisasi terakhir: `dist/` saat ini berisi `638` file (verified `npm.cmd run build`), sedangkan `Downloads/my_pixel_mine_cg_build` belum ada / belum dibuat di mesin ini.
- **Save pemain**: `localStorage` (`GameStateSave.ts`) + **APS (Automatic Progress Save)** CrazyGames otomatis backup/sync antar-device untuk user login CG tanpa kode tambahan. Guest tetap lokal. **Jika IAP ditambah nanti, APS dilarang** → migrasi ke SDK data module.
- **Build lokal vs CG**: perbedaan performa/visual antara lokal/Pages dan CG biasanya disebabkan umur build CG yang tertinggal commit terbaru. Cek hash assets terlebih dahulu.
