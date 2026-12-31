# Twilight Horizon Theme

为 **Google Antigravity** 打造的 **~15 KB** 纯原生 UI 主题插件——仅含一深一浅两套预设。

零 `app.asar` 补丁，零 CDP 调试端口，零常驻后台进程，零实时高斯模糊。装完即用，卸载即净，客户端随便更新也不掉皮。

---

## 为什么做这套主题

市面上多数 Antigravity 美化方案走的是重型路线：改写 `app.asar` 本体、拉起 Node 常驻服务、或往渲染层挂实时 `<feGaussianBlur>` 和全屏动画。好看归好看，代价是显存上涨、滚屏掉帧，官方发版一次还得重新打补丁。

**Twilight Horizon** 回到官方原生 Theme 插件框架本身，用纯静态矢量与克制色盘压出高辨识度：

- **纯静态一次性光栅化**：全部背景为精简 SVG，禁用 `<filter>`、`feGaussianBlur`、`@keyframes` 与遮罩裁剪，浏览器渲染一次即缓存，持续 GPU/CPU 占用归零。
- **100% 实底容器**：所有 `card`、`sidebar` 与弹窗均采用不透明 6 位 Hex 色值，彻底杜绝没有背景模糊时「半透明弹窗透出底字」的花屏感。
- **全量 WCAG AA 对比度校核**：正文、主按钮、行内代码、链接与注释均经脚本实测达标。

---

## 视觉模型与物理叙事

四枚核心色取材自万米高空舷窗下的地平线暮光带：

| 色值 | 名称 | 角色 |
| :--- | :--- | :--- |
| `#83c0ae` | 天青 Teal | 外圈大气层 / 深色主按钮 / 链接与成功态 |
| `#edab3b` | 琥珀黄 Amber | 中层暮光 / 深色行内代码 / LEO 入轨轨道与警告态 |
| `#962c27` | 朱砂红 Crimson | 内圈地平线 / 浅色主按钮与行内代码 / 装饰基色 |
| `#f6efe5` | 米黄 Cream | 深色正文色 / 浅色档案纸基底 |

暗色背景舍弃发冷发青的蓝黑，改采哑光暖炭黑 `#0c0c0a`，辅以纯 `<radialGradient>` 绘出的同心暗晕。

### 轨道几何

画布里的每一根线都有物理落脚点，不做无意义的装饰斜线：

1. **三色等宽弧（`1:1:1`）** —— 从底左 `1/6` 处以 ~38.6° 陡升，经偏心圆弧舒展至右高 `5/9` 处平缓出边，代表**地壳与贴地地平线**。
2. **外侧虚线弧** —— 同心外扩的**卡门线（Kármán Line · 100 km）**，标记大气层与外太空边界。
3. **重力转弯入轨曲线** —— 严格垂直当地地壳法线点火起飞（实测夹角 `89.99°`），单调顺时针压低俯仰角，经 $G^1$ 连续切线穿破卡门线，最终圆化切入近地圆轨道（LEO）并顺着行星曲率微微向下绕行。
4. **阅读区两侧标尺** —— `telemetry-rails-equal.svg` 采用嵌套 viewport 防横向拉伸，只保留极细高度刻度与 `+30° / 00° / -30°` 游标角标，右下角落一枚唯一的三色校准块。

---

## 预设一览

| 预设名称 | 模式 | 底色 / 卡片 | 正文 | 主按钮 | 实测对比度（正文 / 卡片 / 按钮 / 代码 / 注释） |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`Horizon Amber · 升空弹道`** | Dark | `#0c0c0a` / `#161614` | `#f6efe5` | `#83c0ae` | `17.15` / `15.87` / `9.18` / `9.78` / `5.68` |
| **`Horizon Archival · 米黄升空`** | Light | `#f6efe5` / `#fbf7f0` | `#1e242b` | `#962c27` | `13.70` / `14.65` / `6.85` / `6.85` / `5.32` |

> `Horizon Amber` 的行内代码使用 `#edab3b`（琥珀黄），与主按钮 `#83c0ae`（天青）拉开层次；`Horizon Archival` 忠实还原米黄纸底与朱砂红印章感。

---

## 安装与使用

### Windows (PowerShell)

```powershell
git clone https://github.com/DoctorxPriestess/twilight-horizon-theme.git "$env:USERPROFILE\.gemini\config\plugins\twilight-horizon-theme"
```

### macOS / Linux

```bash
git clone https://github.com/DoctorxPriestess/twilight-horizon-theme.git ~/.gemini/config/plugins/twilight-horizon-theme
```

### 应用主题

1. 在 Antigravity 中打开 **Plugins / Customizations** → **Twilight Horizon Theme**（若未出现，重启一次客户端刷新插件列表）。
2. 在 **Themes** 下点击 **`Horizon Amber · 升空弹道`** 或 **`Horizon Archival · 米黄升空`** 的 **Apply**。
3. 之后随时可在 **Settings > Appearance > Preset** 切换或还原为 `Default`。

### 卸载

直接禁用或删除 `~/.gemini/config/plugins/twilight-horizon-theme` 目录即可，客户端本体零残留。

---

## 可视化调参台（可选）

仓库内置零依赖的本地调参页，可在浏览器里实时调节 **Chat 底图透明度、标尺浓淡、节点亮度**，或按需启用 **零模糊羽化阅读幕** 并直接写回主题文件（默认只监听 `127.0.0.1`，不常驻后台）：

```bash
cd ~/.gemini/config/plugins/twilight-horizon-theme
node tools/tuner.mjs
# 端口冲突时可指定：node tools/tuner.mjs --port 19836
```

启动后访问 `http://127.0.0.1:19835`，拖动滑块对照预览区里的 `pwsh` 节点重叠效果，点击 **「应用到本地主题」** 即刻写入；随后在 Antigravity 中切一次预设即可刷新实机画面。将「中心压暗 / 压柔强度」设为 `0%` 时会自动清除多余遮罩节点。

---

## 目录结构

```text
twilight-horizon-theme/
├── plugin.json                        # 插件清单
├── themes/
│   ├── horizon-amber-arc.json         # 深色预设：暖炭黑 + 天青主色 + 升空弹道
│   └── horizon-archival-arc.json      # 浅色预设：米黄档案纸 + 朱砂主色 + 升空弹道
├── assets/
│   ├── arc-equal-home.svg             # 深色 Home 轨道弧与同心暗晕
│   ├── arc-equal-chat.svg             # 深色 Chat 低干扰轨道弧
│   ├── archival-arc-light.svg         # 浅色 Home / Chat 档案轨道弧
│   └── telemetry-rails-equal.svg      # 对话栏两侧防拉伸高度标尺
├── tools/
│   └── tuner.mjs                      # 零依赖本地可视化调参台
├── LICENSE                            # MIT + NO CLAUDE License (MITNC-1.0)
└── README.md
```

---

## 致谢与许可

- 视觉语言受高空暮光摄影与复古航天蓝图排版启发，参考了 [Apollyonin/astra-theme-antigravity](https://github.com/Apollyonin/astra-theme-antigravity)（MIT）的观测终端与等宽遥测表达。
- 本仓库采用 [**MIT + NO CLAUDE License (MITNC-1.0)**](./LICENSE)（`LicenseRef-MITNC-1.0`，源自 [the-shop/mitnc](https://github.com/the-shop/mitnc)）：对除 Anthropic, PBC 及其关联方与 Claude 相关抓取/训练/评估系统之外的任何人，均授予与 MIT 相同的宽松许可。
