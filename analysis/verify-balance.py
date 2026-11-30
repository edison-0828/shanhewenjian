"""Compare shipped native combat against the previously tested sandbox candidate."""
from pathlib import Path
import hashlib
import json
import math

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "outputs" / "balance"
load = lambda mode: json.loads((DATA / f"{mode}.json").read_text(encoding="utf-8"))
original = load("casual")["rows"] + load("holdout")["rows"]
expected = [r for r in original if r["school"] == "hidden"]
expected += load("cap05")["rows"] + load("holdout-charge")["rows"]
expected += [r for r in load("candidate")["rows"] if r["school"] == "venom"] + load("holdout-pierce")["rows"]
current, full = load("verify"), load("verify-full")
assert len(current["rows"]) == len(expected) == 144
assert len(full["rows"]) == 16
assert not current["errors"] and not full["errors"]
fields = ["win", "cleared", "time", "level", "form", "kills", "hp", "maxHp", "damage", "healing", "pressure", "meanHealth"]
def compare(before, after):
    key = lambda r: (r["school"], r["policy"], r["seed"])
    indexed = {key(r):r for r in before}
    assert len(indexed) == len(after)
    for row in after:
        prior = indexed[key(row)]
        for field in fields:
            assert math.isclose(row[field], prior[field], rel_tol=1e-10, abs_tol=1e-7), (key(row), field, prior[field], row[field])
        assert row["arts"] == prior["arts"] and row["buffs"] == prior["buffs"] and row["passives"] == prior["passives"], key(row)
compare(expected, current["rows"])
compare(load("candidate-full")["rows"], full["rows"])
live_html = ROOT / "outputs" / "night-ferry.html"
assert hashlib.sha256(live_html.read_bytes()).hexdigest() == current["htmlHash"] == full["htmlHash"]
assert current["sourceHash"] == full["sourceHash"] != load("casual")["sourceHash"]
counts = {school:sum(r["win"] for r in current["rows"] if r["school"] == school) for school in ["hidden","charge","venom"]}
result = {"sourceHash":current["sourceHash"],"htmlHash":current["htmlHash"],"matched_first_three":144,"matched_full_campaigns":16,"first_three_wins":counts,"full_campaign_wins":sum(r["win"] for r in full["rows"]),"compared_fields":fields,"tolerance":{"relative":1e-10,"absolute":1e-7},"result":"passed"}
(DATA/"implementation-verification.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
report = f"""# 三流派平衡调整：实装验证

2026-11-30，已将前次算法测评的候选方案实装到游戏源代码。

| 流派 | 实装内容 | 48 个配对种子通过前 3 波 |
|---|---|---:|
| 藏锋 | 数值保持原样 | {counts['hidden']}/48 |
| 血战 | 5% 吸血；每逻辑秒治疗加成后的吸血结算额度上限为当前最大气血的 0.5%；对首领攻击伤害乘 1.15 | {counts['charge']}/48 |
| 蚀骨 | 基础剑气穿透 2 名敌人，可继续叠加透锋；毒伤原样 | {counts['venom']}/48 |

吸血额度按逻辑时间的整数秒分桶，所有攻击和目标共用额度。溢出治疗也消耗额度；不限制普通治疗、回气、击杀回血等其他来源。额度字段随检查点保存，旧存档缺少字段时在首次吸血时初始化。固定比例必杀仍扣除首领最大气血的 20%。

## 对照结果

- **144 局前三波模拟与测评候选逐局一致**：胜负、击杀、用时、等级、剑法重数、气血、伤害、回血、压力系数、平均气血、武学和增益构筑均相同（浮点容差 1e-7）。
- **16 局完整十波与测评候选逐局一致，16 局全部通过**：血战与蚀骨、种子 1–4、两种识别危险的操作策略。
- 生产代码原生处理平衡数值；验证运行未额外注入候选参数，避免重复增伤或重复限制吸血。
- 完整 Chrome H5 回归通过：真实剑气命中两个目标与叠毒，吸血跨目标/持续伤害共享限额、治疗加成、秒边界、气血上限变化、溢出结算、旧存档字段，首领倍率、非首领伤害及固定比例必杀。
- 手机流派卡、详情、暂停图册、江湖录、存档和通关流程回归通过；技能 Playwright 选择/移动/轻功路径及截图已复核。

这些数字是机器人模型结果，不是真人玩家胜率，也不代表已经完成 TapTap 手机实机验收。

## 文件与复现

实装源码指纹：`{current['sourceHash']}`。

```powershell
python work/build.py
node work/smoke.mjs --h5 --real-time
node analysis/balance.mjs verify 48 3
node analysis/balance.mjs verify-full 4 10
python analysis/verify-balance.py
```

历史测评继续使用 outputs/balance/game-before.html 及 game-before.json 快照；verify 模式始终读取当前构建。原始验证结果位于 outputs/balance/verify.json、verify-full.json 和 implementation-verification.json。历史报告见 balance-report.md。
"""
(ROOT/"analysis"/"balance-applied.md").write_text(report,encoding="utf-8")
print(json.dumps(result,ensure_ascii=False,indent=2))
