# 山河问剑

国风俯视角肉鸽割草游戏。剑客可选藏峰、破军、毒王三个流派，在十波怪潮中学习武学、合成招式并收集「江湖印录」徽章。战斗支持键鼠和手机横屏触控。

## 构建

从仓库根目录运行以下命令。需要 Python 3.10 或更新版本。

```sh
python -m pip install -r requirements.txt
python work/build.py
```

- `outputs/night-ferry.html` 是可直接打开的独立试玩页。
- `outputs/shanhe-wenjian-h5.zip` 是 TapTap H5 横屏包，入口是包根目录的 `index.html`。
- `work/h5-stage/` 是展开的 H5 目录，可用静态 HTTP 服务器预览。

## 验证

安装 Node.js 24 和 Chrome 后运行浏览器测试。测试脚本使用 Windows 默认位置的 Chrome。

```sh
node work/smoke.mjs --h5 --real-time
```

呼风的龙卷风动画改编自 [Pixelfx](https://github.com/patch-gg/pixelfx)。对应版本和授权文件位于 `work/pixelfx-tornado/`，授权也会随 H5 包分发。
