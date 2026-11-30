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
