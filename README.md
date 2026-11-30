# 剑走偏锋

国风俯视角肉鸽割草游戏。剑客可选藏锋、血战、蚀骨三个流派，在十波怪潮中学习武学、合成招式并收集「江湖录」徽章。战斗支持键鼠和手机横屏触控。

## 存档与手机操作

- 起手武学选定后、进入每个新波次时自动保存检查点。标题页的“继续试炼”从该波开头恢复流派、武学、气血和成长。
- 存档保存在当前设备的浏览器中；清理网站数据或更换设备不能继承。新局开打后替换旧存档，胜利或失败结算后清除。
- 为兼容已有进度，存档键仍使用 `shanhe-wenjian-checkpoint-v1` 和 `shanhe-wenjian-achievements-v1`，不会随产品改名而更换。
- 手机流派卡显示简短打法，“查看详情”打开完整机制说明；查看详情不会选择流派。
- 横屏首页固定提供“开始游戏 / 继续游戏 / 江湖录”。无检查点时，“继续游戏”显示暂无存档并禁用。
- 江湖录支持藏锋、血战、蚀骨切换；流派徽章独立展示，江湖通录三派共享。所有徽章均可点击查看条件、进度和获得状态，已获得徽章可选三枚展示在首页。
- 新封面素材为 `work/title-landscape-v2.png`，内置 ImageGen 生成提示词保存在同名 `.prompt.txt` 文件。

## 公共增益武学

公共增益池共 42 门，三流派共享，不占战斗武学槽。新增战意诀（保持 10 连斩加攻速）、破势诀（高血量目标增伤）、背水诀（自身低血量增伤）、定心诀（自身高血量减伤）、回气诀（轻功结束回血，每 6 秒一次）。现有疾攻诀保留常驻攻速加成。

## 构建

从仓库根目录运行以下命令。需要 Python 3.10 或更新版本。

```sh
python -m pip install -r requirements.txt
python work/build.py
```

- `outputs/night-ferry.html` 是可直接打开的独立试玩页。
- `outputs/jianzou-pianfeng-h5.zip` 是 TapTap H5 横屏包，入口是包根目录的 `index.html`。
- `work/h5-stage/` 是展开的 H5 目录，可用静态 HTTP 服务器预览。

## 验证

本轮专属武学使用藏锋青蓝、血战橙金、蚀骨荧绿标识，覆盖选卡、图册和冷却栏。普通升级改为带历史降权与缺失保底的加权三选一；不再固定送合招材料或每级送基础剑法，首波普通抽取最高紫色，第二波开放橙色，首领奖励另算。怪潮基础生成速率提高 60%，普通小怪经验按 1/1.6 缩放，保留动态压力调节，并用空间分桶减少敌人挤压计算。

本轮对照方法和局限见 `analysis/director-report.md`。新的抽卡与怪潮会影响三流派强度，下面的历史平衡结论不能直接沿用。

三流派平衡模拟的方法、历史结果与复现命令见 `analysis/balance-report.md`，当时实装的验证结果见 `analysis/balance-applied.md`。最新调整取消了血战对首领的额外增伤，保留 5% 吸血及每秒最大气血 0.5% 的吸血结算上限。历史测评使用 `outputs/balance/game-before.html` 快照；`verify` 模式读取当前构建，旧候选的逐局一致性记录不再代表最新数值。

安装 Node.js 20 或更新版本，以及 Chrome 或 Chromium 后运行浏览器测试。`work/smoke.mjs` 会按顺序使用 `CHROME_PATH`、各系统常见安装位置，其中 Windows 仍包含默认路径 `C:/Program Files/Google/Chrome/Application/chrome.exe`。需要额外启动参数时可设置 `CHROME_ARGS`。

```sh
node work/smoke.mjs --h5 --real-time
```

流派平衡和抽卡/怪潮对照脚本使用 Playwright，不再依赖本机 `~/.codex` 路径。首次需要安装依赖和 Chromium：

```sh
npm install
npx playwright install chromium
python work/build.py
node analysis/director-eval.mjs after 4 campaign
node analysis/balance.mjs verify 48 3
node analysis/balance.mjs verify-ten 8 10
```

当前版本的复测结果见 `analysis/balance-report.md` 文末。历史测评快照位于 `outputs/balance/` 和 `outputs/director/`，这些目录不纳入版本库。

呼风的龙卷风动画改编自 [Pixelfx](https://github.com/patch-gg/pixelfx)。对应版本和授权文件位于 `work/pixelfx-tornado/`，授权也会随 H5 包分发。游戏本体的授权尚未选定。
