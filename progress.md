说明（2026-11-30）：本文件是开发过程记录，保留当时用词与产物名，不改写既有条目。游戏后来定名为「剑走偏锋」，H5 包现为 `outputs/jianzou-pianfeng-h5.zip`。下文出现的山河问鉴、山河问剑、`outputs/shanhe-wenjian-h5.zip`，以及藏峰 / 破军 / 毒王等旧流派称呼，分别对应现在的产品名和藏锋 / 血战 / 蚀骨。公共增益「破军诀」本身未改名。

Original prompt: 好 先优化123（波次存档续玩、战斗辨识度、手机卡牌与触控文案）。

- Plan: versioned wave-start checkpoints, visible player marker and clearer enemy warnings, concise school cards with separate detail dialog, mobile wording.
- Validation: existing Chrome regression suite plus checkpoint reload and mobile detail flows; skill Playwright action client and screenshot review.

- Implemented: versioned local wave-start checkpoints with Set serialization, continue screen, clear on win/loss, corrupt-save fallback, storage failure notice, and new-run replacement copy.
- Implemented: larger hero/enemy sprites, player ring and overhead marker, stronger warning outlines, composited allied effects at reduced opacity. Battlefield-backed effect compositing preserves screen/multiply materials without dark rectangles.
- Implemented: concise mobile school descriptions, separate accessible detail dialog, touch wording in selection, battle tips, and ultimate book entry.
- Passed: full `node work/smoke.mjs --h5 --real-time`, including checkpoint reload/build restoration/cleanup/corruption/storage failure and mobile dialog checks. Replaced the fixed real-time wait with a bounded readiness wait to include HUD updates.
- Passed: skill Playwright client with movement, school/art selection, and dodge; inspected screenshot and JSON state. Inspected dense battle, mobile/narrow school cards, and restored-trial screenshots.
- Passed: build, JavaScript syntax, git diff whitespace, ZIP CRC/root entry/asset references/no unresolved placeholders. Deliverables: outputs/night-ferry.html and outputs/shanhe-wenjian-h5.zip.
- Remaining: actual TapTap client testing on Android/iPhone, long-session device performance and storage persistence across platform updates. Checkpoints are local to the browser origin and device, not cloud saves.

## Follow-up: add five common buffs, including attack speed

- Added battleTempo/战意诀 (10-chain conditional attack speed, diminishing stacks), openingStrike/破势诀 (target HP >=80% damage), lastStand/背水诀 (own HP <=35% damage), steadyGuard/定心诀 (own HP >=80% mitigation), dashHeal/回气诀 (dash-end healing, 6-second cooldown, base heal cap 12, healing modifiers). Existing constant attackSpeed/疾攻诀 remains available.
- All five use shared buff drafts, inherited card art/VFX, stack counts and pause-book status; defensive draft pool includes the new mitigation and heal buffs. Total common buffs: 42.
- Passed full H5 real-time Chrome regression, including deterministic three-school availability, tempo expiry/stacks, damage and mitigation thresholds, dash heal cooldown/cap/healing bonus/full-HP behavior, art and book registration. Updated 37-buff assertions to 42 and isolated ultimate screenshot fixture from automatic attacks.
- Passed skill Playwright movement/select/dodge run and screenshot/state review; inspected new buff card screenshot. Rebuilt preview and H5 ZIP, checked all five names and ZIP CRC, syntax and diff whitespace.

## Follow-up: redesign landscape home and school badge collection

- Generated original 16:9 wuxia landscape cover with built-in image_gen; copied final asset to work/title-landscape-v2.png. Exact prompt is in work/title-landscape-v2.prompt.txt. Old cover source preserved; build now uses the new asset.
- Home has three fixed entrances: 开始游戏, 继续游戏 (saved school/wave or disabled with 暂无可用存档), 江湖录. Landscape touch layout includes 844x390 and 568x256 support; portrait entry still supported.
- Rebuilt collection as three school tabs, scrollable medals and a separate interactive detail pane. Three exclusive medals per school; 21 common medals shared. Locked medals reveal conditions/progress; earned medals can be pinned/unpinned for up to three home showcases. Preserved existing achievement IDs and localStorage record key.
- Upgraded canvas medals to 240px with metal borders/rivets and school colors. Added clear acquired/locked/selected states. Fixed detail artwork overflow and compacted short landscape detail layout.
- Passed full real-time H5 regression before final CSS-only compact adjustment, then full H5 regression after: home entrance bounds at both landscape sizes, school filtering, medal details/art bounds, pin/unpin, old achievement persistence, checkpoint restore and buffs. Built-in skill Playwright runs cover home/start/gameplay and records entry/state.
- Inspected actual full-page mobile home, all three school collections, narrow home/collection, and desktop collection screenshots. Screenshot test waits for cover image decode to avoid recording an undecoded background.
- Final preview and ZIP rebuilt; CRC, root entry, placeholders, source JS syntax, expected UI content, and diff whitespace passed. Device-level TapTap testing remains outstanding.

## Follow-up: algorithmic school balance assessment

- Added reproducible actual-engine harness in analysis/balance.mjs and analysis/balance-engine.js. Isolated headless pages disable only visual/DOM/persistence effects; paired seeded spawn and draft streams, 30 Hz campaigns and 60 Hz fixed-target diagnostics.
- Completed 48 original full ten-wave campaigns (8 seeds x 3 schools x 2 competent policies), 48 fixed-difficulty first-three-wave runs, and 144 first-three-wave low-operation runs (48 seeds x 3 schools, seeds 17–48 held out from parameter selection). Also ran original and candidate 81-cell DPS grids and runtime-only tuning comparisons.
- Original low-operation first-three clears: hidden 39/48, charge 48/48, venom 17/48. Candidate: hidden unchanged 39/48, charge 36/48, venom 36/48. Candidate venom pierce 1→2 preserves single-target boss DPS; charge retains 5% leech but limits per-second healing settlement budget to maxHP*0.005 and gains +15% attack damage against bosses (not fixed-fraction ultimate). Candidate ten-wave regression: 8/8 charge and 8/8 venom across two competent policies.
- Stats/holdout/negative-control checks in analysis/summarize-balance.py; report analysis/balance-report.md, raw results outputs/balance/*.json and campaigns.csv. Candidate ranges are proposals, not certified human-player balance. Product combat source and published package were not changed by this assessment.

## Follow-up: implement approved balance candidate

- Implemented venom basePierces=2 and charge bossAttackBonus=0.15/lifestealCap=0.005 while preserving 5% nominal leech. All attacks/targets share a fixed logical-second settlement budget, after healing amplification and before HP clamp; overflow consumes budget. Other healing remains outside this limit. Fixed-percentage ultimate stays at 20%.
- Budget is stored on the hero/checkpoint; absent fields from older checkpoints initialize on first leech. Updated mobile/desktop school cards, detail descriptions and basic form book wording.
- Preserved pre-implementation HTML and metadata in outputs/balance/game-before.* so historical assessment commands reproduce the tested source. New verify modes use current native production logic with no candidate overrides.
- Passed complete real-time Chrome H5 regression and new direct tests for penetration/poison, pierce-buff stacking, shared leech budget, healing amplification/overflow/second boundaries/max-HP changes/old saves, boss-only damage and fixed ultimate. Inspected mobile/narrow cards and skill Playwright gameplay screenshot/state.
- Passed native-versus-sandbox equivalence: 144 first-three-wave runs and 16 full ten-wave campaigns match the original candidate per seed, policy, victory, time, kills, level, form, HP, damage, healing, pressure and build. First-three clear counts remain 39/48, 36/48, 36/48; all 16 full campaigns passed. Evidence: analysis/balance-applied.md and outputs/balance/implementation-verification.json.
- Rebuilt outputs/night-ferry.html and outputs/shanhe-wenjian-h5.zip. No TapTap upload or publication performed.

## Follow-up: remove charge's innate boss bonus

- User retained 5% charge leech and the maxHP*0.005 per-logical-second settlement cap, and explicitly removed the added boss damage. Removed bossAttackBonus from school data, hit calculation, bonus labels and detail description. Venom and hidden settings retained.
- Updated damage regression to require identical unbuffed damage against sword/elite/boss targets while preserving the capped-healing and fixed-ultimate checks. Rebuilt preview and H5 ZIP; CRC and shipped-source checks confirm cap/rate present and boss bonus absent.
- Earlier 144+16 candidate equivalence results are historical for the version with +15%; marked analysis/balance-applied.md and README accordingly, without claiming those rates for this revision.
- Passed full real-time Chrome H5 regression, Playwright select/move/dodge path, mobile school-card screenshot review and ZIP validation for this no-boss-bonus revision.

## Follow-up: exclusive colors, weighted drafts and denser swarms

- Implemented cyan/orange/lime school-exclusive labels, borders and glow across draft cards, pause-book details/icons and cooldown badges, preserving rarity text/borders.
- Normal drafts now use weighted rarity/channel selection, previous-two-pack repeat penalties, rank2+ attack downweighting, school/signature/form/rare drought protection, and wave rarity ceilings. Removed every-upgrade form overwrite and guaranteed recipe-material feeding. Boss fusion/high-rarity reward rules retained; old saves initialize draft history.
- Multiplied normal spawn rate by1.6, raised progressive live limits, moved spawns closer, normalized natural-small-enemy XP by1/1.6, retained adaptive pressure/relief. Replaced pairwise crowd separation scan with neighboring spatial buckets.
- Passed complete real-time H5 smoke regression, including new director assertions and existing checkpoint/skill/buff/badge/leech checks. Adapted old deterministic-form/material test assumptions to explicit fixtures or drought protection.
- Passed skill Playwright select/move/dodge run; inspected screenshot/state, all three exclusive card screenshots, and crowded mobile battlefield. Script syntax, diff whitespace and ZIP CRC/root/current-gameplay checks passed. Built preview and H5 ZIP are current.
- Ran 3000 frozen-build draft packs per school and 48 paired-version three-wave campaigns. Skilled policy remains12/12 clears, mean kills3263→5147, mean level30.8→29.4, mean visible enemies13.7→18.5. Casual policy clears10/12→5/12, so difficulty increased materially. These are small automated samples, not final human/school balance certification. See analysis/director-report.md and raw outputs/director.
- Investigated synthetic renderer stress: synchronous queued draws plus4x CPU throttle were misleading; yielding frames at native CPU gives roughly15ms with60 immortal enemies and38–41ms with180. Original same180-target scene is also slow (~35ms); renderer, not logic, dominates. No claim of certified mobile FPS. Remaining: real TapTap Android/iPhone profiling at peak density and player tests for early deaths and fusion pacing; optimize dense rendering if needed.

## Follow-up: rename game and schools

- Renamed the game to 剑走偏锋 and schools to 藏锋 / 血战 / 蚀骨 across title/home, school definitions, exclusive labels, skill-book names, achievement requirements and documentation. Retained the unrelated common buff 破军诀 and existing technique names.
- Kept hidden/charge/venom IDs and both original shanhe-wenjian localStorage keys, preserving wave saves, builds and achievement records. Historical analysis snapshots/reports retain their original names.
- Build now produces outputs/jianzou-pianfeng-h5.zip; standalone preview remains outputs/night-ferry.html. Updated README and name assertions.
- Passed full real-time H5 regression, compiled-script syntax, ZIP CRC/current label/legacy-key checks and diff whitespace. Ran skill Playwright client; inspected its homepage screenshot/state and regression homepage/school screenshots. No console errors reported. Existing real-device performance testing remains outstanding.

## Follow-up: emphasize school names

- Removed numeric prefixes only from school selection cards; changed its footer to 点击选择流派. Keyboard shortcuts and numbered combat-upgrade choices remain functional.
- Added a dedicated schoolName style: bold900, 20–30px responsive type, wider spacing, and an18px compact-landscape override. Other card titles retain their existing styles.
- Rebuilt preview and renamed H5 ZIP. Passed H5 smoke regression, source syntax, diff whitespace and ZIP CRC checks. Ran skill Playwright client and inspected state/canvas capture, then inspected full desktop and mobile school-page screenshots from smoke (skill canvas capture omits DOM overlay). Names are prominent and fit mobile landscape cards.

## Follow-up: TapTap H5 archive root correction (2026-12-01)

- User reported archive root had3 entries. Confirmed old ZIP directly contained index.html, assets/ and licenses/; TapTap materials skill requires one top-level game folder and its first-level index.html.
- Updated build.py to package every file under game/, retaining relative resource paths and the existing unwrapped local h5-stage development preview. Added ZIP CRC/top-level-folder/entry assertions to the builder and corrected README packaging instructions.
- Rebuilt latest source into outputs/jianzou-pianfeng-h5.zip and delivery copy outputs/jianzou-pianfeng-h5-20261201.zip. Verified14 files, one root game/, game/index.html,12 relative image references, no unresolved placeholders, script syntax and diff whitespace.
- Extracted delivered archive into work/h5-archive-check and tested its actual entry in mobile-landscape Chromium: title, start, school choice, initial art choice and live combat passed with no page/request errors. Screenshot work/package-check.png; helper scripts/verify-h5-package.mjs is local/ignored.
- CLI upload dry-run could not run archive preflight because no app-id is configured; no IDs invented and no upload performed. Local structure checks and extracted-package browser test passed.

## Follow-up: meta progression (心法) and between-wave encounters (江湖奇遇) (2026-12-02)

- New work/meta.js (build placeholder __META__). Insight currency settled in finish(): 6 + 4/wave reached + 10/boss cleared + kills/250 (cap 60) + 40 on win + encounter bonuses; stored in localStorage jianzou-pianfeng-meta-v1, independent of checkpoint and achievement keys.
- Seven-node tree on a fourth home entrance 心法: rootBone (+8 max HP/rank), swordIntent (+3% damage, additive with 剑心), lightStep (+0.06 dash-rate term), insight (+5% XP multiplier), fortune (draft rerolls per run), ironSkin (+1 wave-start guard), rebirth (+1 涅槃). Full refund via 散功重修. Levels snapshot into game.meta in beginBattle, so checkpoints keep their run's values and old saves read as zero.
- Boss prize now flows into openEncounter (waves 1–9). Five encounters, three offered: seclusion (+1 rank to an equipped battle art), library (−30% current HP, extra boss prize), apothecary (+12 max HP, full heal), arena (two elites at next wave start, +15 insight on boss kill), innerDemon (non-boss HP ×1.3, spawn rate and live limit ×1.2, XP ×1.4, +30 insight on boss kill). game.waveMod lives in the checkpointed state and clears on boss defeat. HUD phase shows 擂台/心魔.
- Level draft gains a 4th "机缘 · 换一批" button only while game.rerolls>0; key 4 also triggers it.
- Layout: meta page uses cover background, 4-column cards, compact landscape mode for ≤500px heights; home switches to a 2×2 grid at ≤300px height; landscape ≤500px tightened so the hint no longer clips.
- Smoke updated for four home entrances and encounter step; added meta purchase/persistence/disabled/apply/damage/dash/XP/reroll/settlement/refund tests and all five encounters. Full --h5 --real-time regression passed (one earlier run hit the random-draw "rank cap" assertion, which passed on rerun; that path is unchanged). Screenshots reviewed at 1440×810, 844×390, 568×256 (meta page scrolls at 568×256).
- Not yet done: insight/cost tuning against real players, balance harness runs with non-zero meta, unique mechanics for bosses 4–10.

## Follow-up: unique kits for bosses 4–10 (2026-12-02)

- New work/boss-moves.js (placeholder __BOSS_MOVES__). bossKit(e) applies to wave ≥4 bosses; waves 1–3 keep 守山客/铁衣客/飞星使 code. Moves are data: shapes (line/circle/cone/ring) locked at wind start, wind, opening, power (+1.6/wave), chill, fx, optional prepare/after/next. Generic startBossMove/resolveBossKit/drawBossKitWarning/bossKitStatus/inShape.
- Kits: 4 cleave(+fierce back swing)/quake ring; 5 flame palm cone leaving 3 fire pools/ember rain circles leaving embers; 6 12-lane blade wheel firing bolts (fierce second offset wheel)/blink strike circle at hero with boss relocation; 7 frost nova (2.6s chill)/three ice lanes leaving chill ground; 8 palm trail 3 (fierce 4) chasing circles/golden bell (2.6s wind, damage ×0.25, burst at end); 9 thunder lance 2 (fierce 3)/thunder field two rounds; 10 rotates mixed moves, separate fierce sequence. Fierce at ≤50% HP announces once, wind ×0.9.
- game.bossHazards (burn ticks every 0.6s; chill sets hero.chillUntil, pace ×0.62) ticked in update, drawn under units with boss colour ring, bell glow and hero frost ring; cleared with hero chill on boss defeat. Kit openings take ×1.15 damage like 守山客.
- analysis/balance-engine.js threatAt reads kit shapes via inShape; it does not yet avoid lingering ground hazards.
- Added smoke coverage for all seven kits (status text, telegraph damage or bolts, chains/openings), quake safe centre, fire ground cadence, blink relocation, chill slowdown, bell reduction/opening bonus, palm count, lance repeat, final rotation, hazard cleanup. Full --h5 --real-time regression passed. Telegraph screenshots reviewed for every kit move.
- Not yet done: human tuning of boss damage/wind and balance campaigns for waves 4–10 with the new kits; unique boss sprites (all bosses share the fighter sheet, distinguished by coloured ground ring and telegraph colour).

## Follow-up: hit feedback and sound (2026-12-02)

- New work/juice.js (placeholder __JUICE__, sound map __SFX__). 15 generated sound effects in work/sfx/*.mp3 (TapTap Maker batch_sound_effects, generated through the bound D:\game-studio-maker project and moved here). build.py inlines them as data URIs in the preview and ships assets/sfx/*.mp3 in the H5 zip. sound() plays a decoded sample first (per-name gap, pitch jitter, 8/14 voice cap) and falls back to the old oscillator presets.
- Damage numbers only for elites, bosses, heavy hits and hits >= 40+8*wave; elite/boss hits within 0.16s merge; capped at remaining HP; 14/24 on screen.
- Every enemy gets a white silhouette flash (cached fighterFlash sheet), squash and stronger recoil. Kills throw a fading corpse along the hit angle and leave an ink splat. Elite kill: 0.1s hit-stop, shake, flourish. Chain milestones: 0.06s hit-stop. Heavy-hit stop throttled to 0.25s; stop now runs the sim at 0.12 speed (was 0.42).
- Boss death: bossFall() sweeps remaining enemies, big burst, 0.5 game-seconds at 0.3 speed, then defeatBoss(). Ultimate finishers still call defeatBoss directly.
- Level up plays a chime when the draft opens and blasts nearby enemies back (no damage) when play resumes. XP pickup chime rises with the pickup streak.
- Effect layer composite opacity .55/.65 -> .78/.84; textured sword-qi .61 -> .78.
- Smoke: boss-prize loop now passes through the boss fall; new hit-feedback block decodes all 15 sounds (duration/peak) and checks numbers, flash, corpses, ink, hit-stop, merge, expiry, level blast. Full --h5 --real-time regression passed.
