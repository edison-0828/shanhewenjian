"""Summarize paired actual-engine simulations. No game balance values are written."""
from pathlib import Path
import csv
import hashlib
import json
import math
import random
import statistics as st

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "outputs" / "balance"
NAMES = {"hidden": "藏峰", "charge": "破军", "venom": "毒王"}
MODES = ["baseline", "fixed", "casual", "holdout", "candidate", "capped", "cap1", "cap05", "holdout-pierce", "holdout-charge", "leech3", "candidate-full", "micro", "micro-candidate"]
results = {mode: json.loads((DATA / f"{mode}.json").read_text(encoding="utf-8")) for mode in MODES}
expected = {"baseline":48,"fixed":48,"casual":48,"holdout":96,"candidate":48,"capped":48,"cap1":16,"cap05":16,"holdout-pierce":32,"holdout-charge":32,"leech3":16,"candidate-full":16,"micro":81,"micro-candidate":81}
for mode, size in expected.items():
    assert len(results[mode]["rows"]) == size, (mode, len(results[mode]["rows"]), size)
    assert not results[mode]["errors"], (mode, results[mode]["errors"])
assert len({r["sourceHash"] for r in results.values()}) == 1

def rows(mode, school=None, policy=None):
    return [r for r in results[mode]["rows"] if (not school or r["school"] == school) and (not policy or r.get("policy") == policy)]

def wilson(wins, count):
    z = 1.95996398454
    p = wins/count
    a = p+z*z/(2*count)
    b = z*math.sqrt(p*(1-p)/count+z*z/(4*count*count))
    return [max(0,(a-b)/(1+z*z/count)), min(1,(a+b)/(1+z*z/count))]

def stats(data):
    n = len(data)
    wins = sum(r["win"] for r in data)
    bosses = [b["seconds"] for r in data for b in r["bossTimes"]]
    return {"n":n,"wins":wins,"rate":wins/n,"wilson95":wilson(wins,n),
            "mean_health":st.mean(r["meanHealth"] for r in data),
            "mean_killed_boss_seconds":st.mean(bosses) if bosses else None,
            "mean_runtime_seconds":st.mean(r["time"] for r in data)}

def paired(before, after):
    a = {r["seed"]:r for r in before}
    b = {r["seed"]:r for r in after}
    assert a.keys() == b.keys()
    improved = sum(not a[s]["win"] and b[s]["win"] for s in a)
    regressed = sum(a[s]["win"] and not b[s]["win"] for s in a)
    discord = improved+regressed
    p = min(1, 2*sum(math.comb(discord,k) for k in range(min(improved,regressed)+1))/2**discord) if discord else 1
    delta = [int(b[s]["win"])-int(a[s]["win"]) for s in a]
    rng = random.Random(20261130)
    boots = sorted(sum(rng.choices(delta,k=len(delta)))/len(delta) for _ in range(10000))
    return {"n":len(a),"improved":improved,"regressed":regressed,"rate_delta":st.mean(delta),
            "paired_bootstrap95":[boots[249],boots[9749]],"mcnemar_exact_two_sided":p}

original = rows("casual")+rows("holdout")
venom_after = rows("candidate","venom")+rows("holdout-pierce")
charge_after = rows("cap05")+rows("holdout-charge")
summary = {"sourceHash":results["baseline"]["sourceHash"],"original_stress":{},"candidate_stress":{},"full":{},"fixed_first_three":{},"paired":{}}
for school in NAMES:
    base = [r for r in original if r["school"] == school]
    revised = venom_after if school == "venom" else charge_after if school == "charge" else base
    summary["original_stress"][school] = stats(base)
    summary["candidate_stress"][school] = stats(revised)
    summary["paired"][school] = paired(base,revised)
    summary["full"][school] = {p:stats(rows("baseline",school,p)) for p in ["role","neutral"]}
    summary["fixed_first_three"][school] = {p:stats(rows("fixed",school,p)) for p in ["role","neutral"]}
summary["holdout_venom"] = {"before":stats(rows("holdout","venom")),"after":stats(rows("holdout-pierce")),"paired":paired(rows("holdout","venom"),rows("holdout-pierce"))}
summary["full_candidate"] = {s:{p:stats(rows("candidate-full",s,p)) for p in ["role","neutral"]} for s in ["charge","venom"]}

# Negative controls: unchanged school must be identical across independent runs.
for mode in ["candidate","capped"]:
    before = {r["seed"]:r for r in rows("casual","hidden")}
    for r in rows(mode,"hidden"):
        for field in ["time","kills","level","hp","damage"]:
            assert math.isclose(r[field],before[r["seed"]][field],abs_tol=1e-9), (mode,field)
micro_index = lambda mode:{(r["school"],r["rank"],r["stage"],r["layout"]):r for r in rows(mode)}
base_micro, new_micro = micro_index("micro"), micro_index("micro-candidate")
for key, baseline in base_micro.items():
    if key[0] == "hidden" or key[0] == "venom" and key[3] == "boss" or key[0] == "charge" and key[3] != "boss":
        assert math.isclose(baseline["dps"],new_micro[key]["dps"],rel_tol=1e-8), key
summary["negative_controls"] = "passed: hidden unchanged; venom single-target DPS unchanged; charge non-boss DPS unchanged"
(DATA/"summary.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding="utf-8")
with (DATA/"campaigns.csv").open("w",newline="",encoding="utf-8-sig") as file:
    fields=["mode","school","seed","policy","win","cleared","wave","time","level","kills","hp","maxHp","meanHealth","pressure","healing","taken"]
    writer=csv.DictWriter(file,fieldnames=fields);writer.writeheader()
    for mode in MODES:
        if mode.startswith("micro"):continue
        for r in rows(mode):writer.writerow({k:mode if k=="mode" else r.get(k) for k in fields})

fmt = lambda n:f"{n:.1%}"
table = "\n".join(f"| {NAMES[s]} | {summary['original_stress'][s]['wins']}/48（{fmt(summary['original_stress'][s]['rate'])}） | {summary['candidate_stress'][s]['wins']}/48（{fmt(summary['candidate_stress'][s]['rate'])}） |" for s in NAMES)
ci_table = "\n".join(f"| {NAMES[s]} | {fmt(summary['original_stress'][s]['wilson95'][0])}–{fmt(summary['original_stress'][s]['wilson95'][1])} | {fmt(summary['candidate_stress'][s]['wilson95'][0])}–{fmt(summary['candidate_stress'][s]['wilson95'][1])} |" for s in NAMES)
full_table = "\n".join(f"| {NAMES[s]} | {summary['full'][s]['role']['wins']}/8 | {summary['full'][s]['role']['mean_killed_boss_seconds']:.1f} 秒 | {summary['full'][s]['neutral']['wins']}/8 | {summary['full'][s]['neutral']['mean_killed_boss_seconds']:.1f} 秒 |" for s in NAMES)
micro_table = "\n".join(f"| {NAMES[s]} | {base_micro[s,1,'base','boss']['dps']:.1f} | {base_micro[s,3,'base','boss']['dps']:.1f} | {base_micro[s,5,'fusion','boss']['dps']:.1f} |" for s in NAMES)
report = f"""# 山河问剑：三流派平衡模拟报告

> 状态更新：本文是实装前的历史测评。候选方案现已写入正式源码，实装与逐局一致性验证见 [balance-applied.md](balance-applied.md)；文中“尚未修改”仅描述当时测评阶段。

日期：2026-11-30。结论：当前版本的操作容错存在明显差异。熟练策略都能通关；追经验、不识别预警时，破军更稳，毒王更容易在第一波失败。不能据木桩 DPS 判断谁应当削弱。

## 核心证据：48 个配对种子，前 3 波压力测试

种子 1–16 用于探索；17–48 是未参与选定参数的验证集。操作策略相同：每 0.6 秒追附近修为，无修为时接近/绕敌，不识别攻击预警，近敌才使用轻功。它是可复现的低操作压力模型，**不是实测玩家胜率**。

| 流派 | 当前版本通过前 3 波 | 候选方案通过前 3 波 |
|---|---:|---:|
{table}

| 流派 | 当前通过率 Wilson 95% 区间 | 候选通过率 Wilson 95% 区间 |
|---|---:|---:|
{ci_table}

置信区间只描述该程序模型对随机种子的敏感性，不可外推为手机真人玩家的区间。参数按探索集选择，候选结果也不是独立产品验收。

## 建议作为下一版测试起点的改法

1. **毒王：基础剑气穿透 1 → 2。** 不改毒伤、不改首领倍率。合并样本从 {summary['original_stress']['venom']['wins']}/48 提升至 {summary['candidate_stress']['venom']['wins']}/48；单独验证集从 {summary['holdout_venom']['before']['wins']}/32 提升至 {summary['holdout_venom']['after']['wins']}/32。配对成功率变化 {fmt(summary['paired']['venom']['rate_delta'])}，配对 bootstrap 95% 区间 {fmt(summary['paired']['venom']['paired_bootstrap95'][0])}–{fmt(summary['paired']['venom']['paired_bootstrap95'][1])}。原始固定单体首领 DPS 完全不变；一重基础剑法直线多目标 DPS 约从 80.4 提至 160.9。目的是补清线/覆盖和修为积累，而非抬高单体伤害。
2. **破军：保留 5% 吸血，限制爆发回血，同时对首领攻击伤害 +15%。** 本次具体候选为“每个逻辑秒内，治疗加成后、气血上限截断前的吸血结算额度不超过最大气血的 0.5%（溢出也消耗额度）”；其他回血、回气、首领补血照旧。限制由所有攻击共享，不是每个目标/每门武学各算一次。首领增伤不影响小怪、精英或固定 20% 首领血量的大招。组合把压力模型通过率从 {summary['original_stress']['charge']['wins']}/48 调整到 {summary['candidate_stress']['charge']['wins']}/48。**这是组合干预，不能把全部变化归因于其中某个参数。** 此上限较严格，真人手感仍要验证；可在 0.5%–1%/秒之间进一步测试。
3. **藏峰暂时不改。** 它在压力模型中处于中间，直线穿透和后期回剑有独立优势。目前没有证据支持全局削弱它的伤害。

破军单独 5% → 3% 吸血的探索结果为 {sum(r['win'] for r in rows('leech3'))}/16，仍与原版一致；它不是有效的首轮平衡手段。测试过的“首领 +15% + 每秒最大气血 2%/1% 的吸血上限”也仍是 16/16，不能据此声称已经解决容错差异。

候选方案的观察通过率最大差距为 {(max(v['rate'] for v in summary['candidate_stress'].values())-min(v['rate'] for v in summary['candidate_stress'].values()))*100:.2f} 个百分点，而原版为 {(max(v['rate'] for v in summary['original_stress'].values())-min(v['rate'] for v in summary['original_stress'].values()))*100:.2f} 个百分点。这表明方向值得试，不代表数值已经最终平衡。

## 完整十波：48 局原版对局

每流派 8 个种子、2 种策略。role 每 0.2 秒判断危险、按流派有效距离走位，破军主动冲阵；neutral 每 0.6 秒判断危险，使用共同的 190 像素目标距离，无主动冲阵。两者都识别部分预警，远强于上面的压力模型。

| 流派 | role 通关 | role 平均首领耗时 | neutral 通关 | neutral 平均首领耗时 |
|---|---:|---:|---:|---:|
{full_table}

原版全部通过说明这些机器人策略下存在通过率天花板，不能反推出三派已平衡。破军在缺乏主动冲阵时，首领战明显变慢，体现其操作依赖。全程平均气血比例也明显高于另外两派。

候选完整十波补查：破军 {sum(r['win'] for r in rows('candidate-full','charge'))}/8、毒王 {sum(r['win'] for r in rows('candidate-full','venom'))}/8（种子 1–4，两种策略）。它用于排查明显后期崩溃，样本不足以证明长期平衡。

## 固定装备木桩测试

共 81 组原版场景及对应候选场景。每组 45 逻辑秒，1/60 秒步进；敌人不移动、不攻击，保持不死亡。单体首领最大气血参数为 9000；直线/环绕小怪最大气血参数为 150。破军每 2.5 秒触发一次冲阵重斩，不改变站位。五重合招配置为五重基础剑法、一重本派合招和可用本派被动，不带公共武学或增益。

| 流派 | 一重基础剑法：单体 DPS | 三重基础剑法：单体 DPS | 五重基础剑法＋合招被动：单体 DPS |
|---|---:|---:|---:|
{micro_table}

不能把这些输出当作实战胜率：不死亡木桩无法体现传染击杀链、斩杀收益、吸血价值或实际走位；近战接敌成本也被移除。它只用于解释差异和核对改动是否影响预期目标。毒王单体并不弱，不能凭其较高单体 DPS 直接削毒伤。

## 算法与边界

- 使用现有 HTML 游戏中的 update、hit、slash、poisonDamage、spawn、draftChoices、首领、合招和成长逻辑，运行于独立 headless Chromium 页面；没有另造一套伤害模型。只关闭画面、声音、DOM 展示、成就写入和检查点持久化。
- 自动选择起手武学、基础剑法进阶、本派合招材料和生存/输出增益；同一评分规则跨流派使用，但这仍只是一个选牌策略。
- 对局步进 1/30 秒，木桩 1/60 秒。所有计时是逻辑秒，不是实机墙钟时间；未模拟手机卡顿、触控误差或渲染慢动作的实际等待。
- 敌人和抽卡使用独立的固定种子随机流；不同流派会改变击杀、移动、刷怪与抽卡次数。因此完整对局是配对种子，**不是逐帧相同敌人和装备**。精确相同阵型/数量的比较只在木桩场景成立。
- 原版对局保留动态难度、首领前补血、回气与公共武学。另有 48 局固定压力系数 1 的前三波测试用于交叉核对，结果同样显示破军首领耗时偏长、续航更稳。
- 负对照通过：未改动的藏峰在候选试验中 time/kills/level/hp/damage 与原版一致；毒王单体 DPS 不变；破军非首领 DPS 不变。全部记录未返回 JS 错误。
- **没有修改 work/ 下的游戏数值，也没有重新发布游戏。** 所有候选干预只发生在隔离浏览器内。

## 复现与原始数据

源码指纹（游戏核心文件合并 SHA-256）：`{summary['sourceHash']}`。

从仓库根目录先执行正常构建，再运行（需要 Node.js、Python 和 Playwright；可复用 Codex develop-web-game 技能已安装的 Playwright）：

```powershell
python work/build.py
node analysis/balance.mjs baseline 8 10
node analysis/balance.mjs fixed 8 3
node analysis/balance.mjs casual 16 3
node analysis/balance.mjs holdout 32 3 17
node analysis/balance.mjs candidate 16 3
node analysis/balance.mjs capped 16 3
node analysis/balance.mjs cap1 16 3
node analysis/balance.mjs cap05 16 3
node analysis/balance.mjs holdout-pierce 32 3 17
node analysis/balance.mjs holdout-charge 32 3 17
node analysis/balance.mjs leech3 16 3
node analysis/balance.mjs candidate-full 4 10
node analysis/balance.mjs micro
node analysis/balance.mjs micro-candidate
python analysis/summarize-balance.py
```

结果位于 outputs/balance/*.json；汇总为 summary.json，逐局数据为 campaigns.csv。bootstrap 固定种子为 20261130，共 10000 次配对重采样；另提供双侧精确 McNemar 检验结果，未将其当作真人试验显著性。
"""
(ROOT/"analysis"/"balance-report.md").write_text(report,encoding="utf-8")
print(json.dumps({"original":summary["original_stress"],"candidate":summary["candidate_stress"],"holdout_venom":summary["holdout_venom"],"candidate_full":summary["full_candidate"],"controls":summary["negative_controls"]},ensure_ascii=False,indent=2))
