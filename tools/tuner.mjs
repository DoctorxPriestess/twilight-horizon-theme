#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_DIR = path.resolve(__dirname, "..");

function resolvePort() {
  const idx = process.argv.indexOf("--port");
  const raw = idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : process.env.PORT;
  const n = Number(raw);
  if (Number.isInteger(n) && n >= 1 && n <= 65535) return n;
  return 19835;
}

const PORT = resolvePort();
const FILES = {
  darkTheme: path.join(PLUGIN_DIR, "themes", "horizon-amber-arc.json"),
  lightTheme: path.join(PLUGIN_DIR, "themes", "horizon-archival-arc.json"),
  darkRail: path.join(PLUGIN_DIR, "assets", "telemetry-rails-equal.svg"),
  lightVeil: path.join(PLUGIN_DIR, "assets", "archival-veil-light.svg"),
  darkChat: path.join(PLUGIN_DIR, "assets", "arc-equal-chat.svg"),
  lightChat: path.join(PLUGIN_DIR, "assets", "archival-arc-light.svg"),
};
const ALLOWED_ASSETS = {
  "arc-equal-chat.svg": FILES.darkChat,
  "archival-arc-light.svg": FILES.lightChat,
  "telemetry-rails-equal.svg": FILES.darkRail,
};

const NODE_RATIOS = {
  launch: 0.82 / 0.92,
  ring: 0.78 / 0.92,
  dot: 1,
  leoRing: 0.52 / 0.92,
  leoDot: 0.85 / 0.92,
};

const clamp = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;

function parseVeilGradient(svgText, gradId) {
  const re = new RegExp(`<linearGradient\\s+id="${gradId}"[\\s\\S]*?<\\/linearGradient>`);
  const match = svgText.match(re);
  if (!match) return { veilOpacity: 0, coreWidth: 84, featherWidth: 8 };
  const stops = [...match[0].matchAll(/offset="([0-9.]+)%"[^>]*stop-opacity="([0-9.]+)"/g)].map(
    (m) => ({ offset: parseFloat(m[1]), opacity: parseFloat(m[2]) })
  );
  if (stops.length < 2) return { veilOpacity: 0, coreWidth: 84, featherWidth: 8 };
  const maxOp = Math.max(...stops.map((s) => s.opacity));
  if (maxOp <= 0.001) return { veilOpacity: 0, coreWidth: 84, featherWidth: 8 };
  const coreStops = stops.filter((s) => Math.abs(s.opacity - maxOp) < 0.005);
  const coreStart = coreStops.length ? coreStops[0].offset : 8;
  const coreEnd = coreStops.length ? coreStops[coreStops.length - 1].offset : 92;
  const zeroLeft = stops.filter((s) => s.offset <= coreStart && s.opacity <= 0.001).pop();
  const edgeStart = zeroLeft ? zeroLeft.offset : 0;
  return {
    veilOpacity: r2(maxOp),
    coreWidth: r2(Math.max(40, Math.min(100, coreEnd - coreStart))),
    featherWidth: r2(Math.max(0, Math.min(25, coreStart - edgeStart))),
  };
}

function buildVeilStops(color, veilOpacity, coreWidth, featherWidth) {
  const op = clamp(veilOpacity, 0, 0.98, 0.8);
  const cw = clamp(coreWidth, 40, 100, 84);
  const coreStart = (100 - cw) / 2;
  const coreEnd = 100 - coreStart;
  const fw = Math.min(clamp(featherWidth, 0, 25, 8), coreStart);
  const edgeStart = coreStart - fw;
  const edgeEnd = coreEnd + fw;
  const lines = [];
  if (fw > 0.05) {
    lines.push(`      <stop offset="${r2(edgeStart)}%" stop-color="${color}" stop-opacity="0"/>`);
    lines.push(`      <stop offset="${r2(edgeStart + fw * 0.45)}%" stop-color="${color}" stop-opacity="${r3(op * 0.55)}"/>`);
  }
  lines.push(`      <stop offset="${r2(coreStart)}%" stop-color="${color}" stop-opacity="${r3(op)}"/>`);
  lines.push(`      <stop offset="${r2(coreEnd)}%" stop-color="${color}" stop-opacity="${r3(op)}"/>`);
  if (fw > 0.05) {
    lines.push(`      <stop offset="${r2(edgeEnd - fw * 0.45)}%" stop-color="${color}" stop-opacity="${r3(op * 0.55)}"/>`);
    lines.push(`      <stop offset="${r2(edgeEnd)}%" stop-color="${color}" stop-opacity="0"/>`);
  }
  return lines.join("\n");
}

function stripDarkVeil(svgText) {
  return svgText
    .replace(/\r?\n  <defs>\s*(?:<!--[\s\S]*?-->\s*)?<linearGradient\s+id="readVeil"[\s\S]*?<\/linearGradient>\s*<\/defs>\r?\n  <rect[^>]*fill="url\(#readVeil\)"\/>\r?\n?/, "\n");
}

function applyDarkVeil(svgText, veilOpacity, coreWidth, featherWidth) {
  const clean = stripDarkVeil(svgText);
  if (veilOpacity <= 0.001) return clean;
  const stops = buildVeilStops("#0c0c0a", veilOpacity, coreWidth, featherWidth);
  const block = [
    `  <defs>`,
    `    <linearGradient id="readVeil" x1="0" y1="0" x2="1" y2="0">`,
    stops,
    `    </linearGradient>`,
    `  </defs>`,
    `  <rect x="0" y="0" width="1000" height="1000" fill="url(#readVeil)"/>`,
    ``,
  ].join("\n");
  return clean.replace(/(<svg[^>]*>\r?\n)/, `$1${block}`);
}

function buildLightVeilSvg(veilOpacity, coreWidth, featherWidth) {
  const stops = buildVeilStops("#f6efe5", veilOpacity, coreWidth, featherWidth);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" shape-rendering="geometricPrecision">`,
    `  <defs>`,
    `    <linearGradient id="readVeilLight" x1="0" y1="0" x2="1" y2="0">`,
    stops,
    `    </linearGradient>`,
    `  </defs>`,
    `  <rect x="0" y="0" width="1000" height="1000" fill="url(#readVeilLight)"/>`,
    `</svg>`,
    ``,
  ].join("\n");
}

function parseDarkNodeOpacity(svgText) {
  const m = svgText.match(/<circle\s+cx="882\.9"\s+cy="576\.9"\s+r="2\.2"\s+fill="#edab3b"\s+fill-opacity="([0-9.]+)"/);
  return m ? r2(parseFloat(m[1])) : 0.92;
}

function updateDarkNodeOpacity(svgText, nodeOp) {
  const n = clamp(nodeOp, 0, 1, 0.92);
  const f = (ratio) => r2(Math.min(1, n * ratio));
  return svgText
    .replace(/(<circle\s+cx="635\.7"\s+cy="742\.4"\s+r="2\.2"\s+fill="#e26d5c"\s+fill-opacity=")[0-9.]+(")/, `$1${f(NODE_RATIOS.launch)}$2`)
    .replace(/(<circle\s+cx="882\.9"\s+cy="576\.9"\s+r="6"\s+fill="none"\s+stroke="#edab3b"\s+stroke-opacity=")[0-9.]+(")/, `$1${f(NODE_RATIOS.ring)}$2`)
    .replace(/(<circle\s+cx="882\.9"\s+cy="576\.9"\s+r="2\.2"\s+fill="#edab3b"\s+fill-opacity=")[0-9.]+(")/, `$1${f(NODE_RATIOS.dot)}$2`)
    .replace(/(<circle\s+cx="1424\.7"\s+cy="441\.2"\s+r="4\.2"\s+fill="none"\s+stroke="#f6efe5"\s+stroke-opacity=")[0-9.]+(")/, `$1${f(NODE_RATIOS.leoRing)}$2`)
    .replace(/(<circle\s+cx="1424\.7"\s+cy="441\.2"\s+r="1\.6"\s+fill="#edab3b"\s+fill-opacity=")[0-9.]+(")/, `$1${f(NODE_RATIOS.leoDot)}$2`);
}

function readState() {
  const darkTheme = JSON.parse(fs.readFileSync(FILES.darkTheme, "utf8"));
  const lightTheme = JSON.parse(fs.readFileSync(FILES.lightTheme, "utf8"));
  const darkRailSvg = fs.readFileSync(FILES.darkRail, "utf8");
  const darkChatSvg = fs.readFileSync(FILES.darkChat, "utf8");
  const lightVeilSvg = fs.existsSync(FILES.lightVeil) ? fs.readFileSync(FILES.lightVeil, "utf8") : "";

  const darkVeil = parseVeilGradient(darkRailSvg, "readVeil");
  const lightVeil = lightVeilSvg ? parseVeilGradient(lightVeilSvg, "readVeilLight") : { veilOpacity: 0, coreWidth: 84, featherWidth: 8 };

  return {
    dark: {
      ...darkVeil,
      chatOpacity: r2(darkTheme.wallpapers.chat.opacity),
      columnOpacity: r2(darkTheme.wallpapers.chatColumn?.opacity ?? 0.5),
      nodeOpacity: parseDarkNodeOpacity(darkChatSvg),
    },
    light: {
      ...lightVeil,
      chatOpacity: r2(lightTheme.wallpapers.chat.opacity),
      columnOpacity: r2(lightTheme.wallpapers.chatColumn?.opacity ?? 0.9),
      nodeOpacity: 1,
    },
  };
}

function isAllowedHost(req) {
  const host = (req.headers.host || "").toLowerCase();
  return host === `127.0.0.1:${PORT}` || host === `localhost:${PORT}`;
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return origin === `http://127.0.0.1:${PORT}` || origin === `http://localhost:${PORT}`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 16384) {
        req.destroy();
        reject(new Error("Body too large"));
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

const HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Twilight Horizon · 阅读幕可视化调参台</title>
<style>
  :root {
    --bg: #0c0c0a;
    --panel: #141412;
    --card: #1a1a17;
    --border: rgba(246, 239, 229, 0.14);
    --fg: #f6efe5;
    --muted: #9b968c;
    --teal: #83c0ae;
    --amber: #edab3b;
    --crimson: #962c27;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; height: 100%;
    background: var(--bg); color: var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    overflow: hidden;
  }
  .app { display: grid; grid-template-columns: 336px 1fr; height: 100vh; }
  .sidebar {
    background: var(--panel); border-right: 1px solid var(--border);
    padding: 18px 18px 20px; overflow-y: auto;
    display: flex; flex-direction: column; gap: 14px;
  }
  .brand { display: flex; flex-direction: column; gap: 4px; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
  .brand-row { display: flex; align-items: center; gap: 8px; }
  .tri-bar { display: inline-flex; height: 10px; gap: 2px; }
  .tri-bar span { display: block; width: 10px; height: 100%; border-radius: 1px; }
  h1 { font-size: 15px; margin: 0; letter-spacing: 0.4px; font-weight: 600; }
  .sub { font-size: 12px; color: var(--muted); }
  .mode-tabs {
    display: grid; grid-template-columns: 1fr 1fr; gap: 6px;
    background: #0d0d0b; padding: 4px; border-radius: 8px; border: 1px solid var(--border);
  }
  .mode-tab {
    border: 0; background: transparent; color: var(--muted);
    padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600;
    transition: all 0.15s ease;
  }
  .mode-tab.active.dark { background: rgba(131, 192, 174, 0.18); color: var(--teal); box-shadow: inset 0 0 0 1px rgba(131, 192, 174, 0.45); }
  .mode-tab.active.light { background: rgba(246, 239, 229, 0.92); color: #1e242b; }
  .badge-row {
    display: flex; justify-content: space-between; align-items: center;
    background: var(--card); border: 1px solid var(--border);
    border-radius: 8px; padding: 9px 12px; font-size: 12px;
  }
  .badge-val { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; color: var(--amber); }
  .control { display: flex; flex-direction: column; gap: 5px; }
  .control.disabled { opacity: 0.36; pointer-events: none; }
  .control-head { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; }
  .control-head label { color: var(--fg); font-weight: 500; }
  .control-head span { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--teal); font-size: 12px; }
  .control-hint { font-size: 11px; color: var(--muted); line-height: 1.35; }
  input[type="range"] { width: 100%; accent-color: var(--teal); cursor: pointer; height: 5px; background: #2b2b27; border-radius: 4px; }
  .divider { height: 1px; background: var(--border); margin: 2px 0; }
  .check-row { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--fg); cursor: pointer; }
  .check-row input { accent-color: var(--amber); cursor: pointer; }
  .actions { margin-top: auto; display: flex; flex-direction: column; gap: 8px; padding-top: 8px; }
  .btn {
    border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px;
    font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.15s ease;
  }
  .btn-primary { background: var(--teal); color: #07120f; border-color: var(--teal); }
  .btn-primary:hover { filter: brightness(1.07); }
  .btn-secondary { background: var(--card); color: var(--fg); }
  .btn-secondary:hover { background: #242420; }
  .status { min-height: 18px; font-size: 12px; color: var(--muted); text-align: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .status.ok { color: var(--teal); }
  .status.err { color: #e26d5c; }

  .stage-wrap { display: flex; flex-direction: column; height: 100vh; padding: 16px; gap: 10px; background: #080807; }
  .stage-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--muted); gap: 12px; }
  .stage-top code { color: var(--amber); background: rgba(237, 171, 59, 0.1); padding: 2px 6px; border-radius: 4px; font-family: ui-monospace, monospace; }
  .stage {
    position: relative; flex: 1; border-radius: 10px; overflow: hidden;
    border: 1px solid var(--border); background: #0c0c0a; user-select: none;
  }
  .stage.light { background: #f6efe5; }
  .bg-layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .bg-layer svg { width: 100%; height: 100%; display: block; }
  .col-layer { position: absolute; top: 0; bottom: 0; left: 50%; transform: translateX(-50%); width: 62%; pointer-events: none; }
  .col-veil, .col-rails { position: absolute; inset: 0; width: 100%; height: 100%; }
  .guides { position: absolute; inset: 0; pointer-events: none; display: none; }
  .guides.show { display: block; }
  .guide-line { position: absolute; top: 0; bottom: 0; width: 0; border-left: 1px dashed rgba(237, 171, 59, 0.72); }
  .guide-line.outer { border-left-color: rgba(131, 192, 174, 0.72); }
  .guide-tag {
    position: absolute; top: 8px; transform: translateX(-50%);
    font-family: ui-monospace, monospace; font-size: 10px; padding: 2px 5px;
    border-radius: 3px; background: rgba(12, 12, 10, 0.85); color: #f6efe5;
    border: 1px solid rgba(246, 239, 229, 0.25); white-space: nowrap;
  }
  .prose-layer {
    position: absolute; inset: 0; display: flex; flex-direction: column;
    justify-content: flex-start; padding: 0 3.2rem; pointer-events: none;
    color: #f6efe5; font-size: 14px; line-height: 1.78;
  }
  .stage.light .prose-layer { color: #1e242b; }
  .msg-user {
    align-self: flex-end; max-width: 72%; margin-top: 10%;
    background: #161614; border: 1px solid rgba(131, 192, 174, 0.34);
    border-radius: 12px; padding: 10px 14px; font-size: 13px;
  }
  .stage.light .msg-user { background: #fbf7f0; border-color: rgba(131, 192, 174, 0.55); }
  .msg-ai { margin-top: 22px; font-size: 13.5px; }
  .msg-ai h3 { margin: 0 0 8px; font-size: 14px; font-weight: 600; }
  .msg-ai p { margin: 6px 0; }
  .inline-code {
    display: inline-block; padding: 0 6px; border-radius: 4px;
    background: rgba(246, 239, 229, 0.08);
    color: #edab3b; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px;
  }
  .stage.light .inline-code { background: rgba(30, 36, 43, 0.07); color: #962c27; }
  .pwsh-target { position: absolute; left: 55.18%; top: 57.69%; transform: translate(-50%, -50%); white-space: nowrap; font-size: 13.5px; pointer-events: none; }
  .composer-mock {
    position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%);
    width: calc(62% - 5.5rem); background: #161614; border: 1px solid rgba(131, 192, 174, 0.34);
    border-radius: 14px; padding: 10px 14px; font-size: 12.5px; color: #8d8a82; pointer-events: none;
  }
  .stage.light .composer-mock { background: #fbf7f0; border-color: rgba(150, 44, 39, 0.25); color: #696159; }
</style>
</head>
<body>
<div class="app">
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-row">
        <span class="tri-bar"><span style="background:#83c0ae"></span><span style="background:#edab3b"></span><span style="background:#962c27"></span></span>
        <h1>Twilight Horizon · 调参台</h1>
      </div>
      <div class="sub">零依赖 · 实时预览 · 直接写入本地主题文件</div>
    </div>

    <div class="mode-tabs">
      <button class="mode-tab active dark" id="tabDark" onclick="switchMode('dark')">深色 · Amber</button>
      <button class="mode-tab light" id="tabLight" onclick="switchMode('light')">浅色 · Archival</button>
    </div>

    <div class="badge-row">
      <span>中心区等效遮罩强度</span>
      <span class="badge-val" id="effectiveBadge">--%</span>
    </div>

    <div class="control">
      <div class="control-head"><label for="veilOpacity">中心压暗 / 压柔强度</label><span id="valVeilOpacity">0%</span></div>
      <input id="veilOpacity" type="range" min="0" max="95" step="1" />
      <div class="control-hint">0% 为关闭阅读幕（不写入遮罩标签）；大于 0% 时自动挂载羽化幕。</div>
    </div>

    <div class="control">
      <div class="control-head"><label for="coreWidth">核心范围宽度</label><span id="valCoreWidth">84%</span></div>
      <input id="coreWidth" type="range" min="40" max="100" step="1" />
      <div class="control-hint">全强度阅读幕在 <code>chatColumn</code> 内横向覆盖的百分比。</div>
    </div>

    <div class="control">
      <div class="control-head"><label for="featherWidth">边缘羽化过渡宽度</label><span id="valFeatherWidth">8%</span></div>
      <input id="featherWidth" type="range" min="0" max="25" step="0.5" />
      <div class="control-hint">阅读幕从满强度向两侧渐隐至 0% 的过渡带宽。</div>
    </div>

    <div class="divider"></div>

    <div class="control">
      <div class="control-head"><label for="chatOpacity">底图整体透明度</label><span id="valChatOpacity">50%</span></div>
      <input id="chatOpacity" type="range" min="10" max="100" step="1" />
      <div class="control-hint">控制整张背景轨道图的透明度（<code>wallpapers.chat.opacity</code>）。</div>
    </div>

    <div class="control">
      <div class="control-head"><label for="columnOpacity">chatColumn 图层透明度</label><span id="valColumnOpacity">50%</span></div>
      <input id="columnOpacity" type="range" min="20" max="100" step="1" />
      <div class="control-hint">深色模式下同时影响阅读幕与左右高度标尺整体浓淡。</div>
    </div>

    <div class="control" id="nodeControl">
      <div class="control-head"><label for="nodeOpacity">卡门突破节点亮度</label><span id="valNodeOpacity">92%</span></div>
      <input id="nodeOpacity" type="range" min="0" max="100" step="1" />
      <div class="control-hint">调节右下方撞上 <code>pwsh</code> 的琥珀节点圈与发射点亮度。</div>
    </div>

    <div class="divider"></div>

    <div class="control">
      <div class="control-head"><label for="colSimWidth">预览模拟正文栏宽</label><span id="valColSimWidth">62%</span></div>
      <input id="colSimWidth" type="range" min="45" max="88" step="1" value="62" />
      <div class="control-hint">仅用于预览不同窗口宽度下的效果，不写入主题。</div>
    </div>

    <label class="check-row">
      <input id="showGuides" type="checkbox" checked />
      <span>显示遮罩边界辅助线（青=羽化起止 / 黄=核心区）</span>
    </label>

    <div class="actions">
      <button class="btn btn-primary" onclick="applyChanges()">应用到本地主题</button>
      <button class="btn btn-secondary" onclick="resetDefaults()">恢复默认（整体 50%）</button>
      <div class="status" id="status">已读取当前本地插件配置</div>
    </div>
  </aside>

  <main class="stage-wrap">
    <div class="stage-top">
      <span>预览图：已将 <code>pwsh</code> 行内代码叠在卡门突破节点 <code>(882.9, 576.9)</code> 上方便对照</span>
      <span>保存后在 Antigravity 切一次预设即刻刷新</span>
    </div>
    <div class="stage" id="stage">
      <div class="bg-layer" id="bgLayer"></div>
      <div class="col-layer" id="colLayer">
        <div class="col-veil" id="colVeil"></div>
        <div class="col-rails" id="colRails"></div>
        <div class="guides show" id="guides">
          <div class="guide-line outer" id="gEdgeStart"><span class="guide-tag">羽化</span></div>
          <div class="guide-line" id="gCoreStart"><span class="guide-tag">核心</span></div>
          <div class="guide-line" id="gCoreEnd"><span class="guide-tag">核心</span></div>
          <div class="guide-line outer" id="gEdgeEnd"><span class="guide-tag">羽化</span></div>
        </div>
        <div class="prose-layer">
          <div class="msg-user">调节底图整体透明度、标尺浓淡，或按需启用零模糊羽化阅读幕。</div>
          <div class="msg-ai">
            <h3>分层预览</h3>
            <p>1. <strong>底图锐度保留</strong>：全静态 SVG 一次光栅化，无模糊、无持续 GPU 开销。</p>
            <p>2. <strong>按需阅读幕</strong>：设为 0% 时不向 SVG 注入任何遮罩节点，保持文件最简。</p>
            <p>3. <strong>撞色实测</strong>：对照下方 <span class="inline-code">pwsh</span> 与卡门突破节点的重叠可读性。</p>
          </div>
        </div>
      </div>
      <div class="pwsh-target"><span style="opacity:0.7">Windows </span><span class="inline-code">pwsh</span><span style="opacity:0.7"> 重叠实测</span></div>
      <div class="composer-mock">随时提问，@ 可提及，/ 可执行操作</div>
    </div>
  </main>
</div>

<script>
const DEFAULTS = {
  dark: { veilOpacity: 0, coreWidth: 84, featherWidth: 8, chatOpacity: 0.5, columnOpacity: 0.5, nodeOpacity: 0.92 },
  light: { veilOpacity: 0, coreWidth: 84, featherWidth: 8, chatOpacity: 0.5, columnOpacity: 0.9, nodeOpacity: 1 }
};
const NODE_RATIOS = { launch: 0.82 / 0.92, ring: 0.78 / 0.92, dot: 1, leoRing: 0.52 / 0.92, leoDot: 0.85 / 0.92 };

let mode = "dark";
let state = JSON.parse(JSON.stringify(DEFAULTS));
let svgs = { darkChat: "", lightChat: "", darkRail: "" };

const $ = (id) => document.getElementById(id);
const sliders = ["veilOpacity", "coreWidth", "featherWidth", "chatOpacity", "columnOpacity", "nodeOpacity"];

function syncSlidersFromState() {
  const s = state[mode];
  $("veilOpacity").value = Math.round(s.veilOpacity * 100);
  $("coreWidth").value = s.coreWidth;
  $("featherWidth").value = s.featherWidth;
  $("chatOpacity").value = Math.round(s.chatOpacity * 100);
  $("columnOpacity").value = Math.round(s.columnOpacity * 100);
  $("nodeOpacity").value = Math.round(s.nodeOpacity * 100);
  $("nodeControl").classList.toggle("disabled", mode !== "dark");
  updateLabelsAndPreview();
}

function updateLabelsAndPreview() {
  const s = state[mode];
  const cw = s.coreWidth;
  const coreStart = (100 - cw) / 2;
  const coreEnd = 100 - coreStart;
  const fw = Math.min(s.featherWidth, coreStart);
  const edgeStart = coreStart - fw;
  const edgeEnd = coreEnd + fw;
  const eff = Math.round(s.veilOpacity * s.columnOpacity * 100);

  $("valVeilOpacity").textContent = Math.round(s.veilOpacity * 100) + "%";
  $("valCoreWidth").textContent = cw + "%";
  $("valFeatherWidth").textContent = s.featherWidth + "%";
  $("valChatOpacity").textContent = Math.round(s.chatOpacity * 100) + "%";
  $("valColumnOpacity").textContent = Math.round(s.columnOpacity * 100) + "%";
  $("valNodeOpacity").textContent = Math.round(s.nodeOpacity * 100) + "%";
  $("effectiveBadge").textContent = eff + "%";

  const colW = $("colSimWidth").value + "%";
  $("valColSimWidth").textContent = colW;
  $("colLayer").style.width = colW;
  document.querySelector(".composer-mock").style.width = "calc(" + colW + " - 5.5rem)";

  $("stage").classList.toggle("light", mode === "light");
  $("tabDark").classList.toggle("active", mode === "dark");
  $("tabLight").classList.toggle("active", mode === "light");

  let chatMarkup = mode === "dark" ? svgs.darkChat : svgs.lightChat;
  if (mode === "dark" && chatMarkup) {
    const n = s.nodeOpacity;
    const f = (ratio) => (Math.round(Math.min(1, n * ratio) * 100) / 100).toString();
    chatMarkup = chatMarkup
      .replace(/(cx="635\\.7"[^>]*fill-opacity=")[0-9.]+(")/, "$1" + f(NODE_RATIOS.launch) + "$2")
      .replace(/(cx="882\\.9"[^>]*stroke-opacity=")[0-9.]+(")/, "$1" + f(NODE_RATIOS.ring) + "$2")
      .replace(/(cx="882\\.9"[^>]*fill-opacity=")[0-9.]+(")/, "$1" + f(NODE_RATIOS.dot) + "$2")
      .replace(/(cx="1424\\.7"[^>]*stroke-opacity=")[0-9.]+(")/, "$1" + f(NODE_RATIOS.leoRing) + "$2")
      .replace(/(cx="1424\\.7"[^>]*fill-opacity=")[0-9.]+(")/, "$1" + f(NODE_RATIOS.leoDot) + "$2");
  }
  $("bgLayer").innerHTML = chatMarkup;
  $("bgLayer").style.opacity = s.chatOpacity;

  const rgb = mode === "dark" ? "12, 12, 10" : "246, 239, 229";
  const op = s.veilOpacity;
  if (op <= 0.001) {
    $("colVeil").style.background = "none";
  } else {
    const stops = [];
    if (fw > 0.05) {
      stops.push(\`rgba(\${rgb}, 0) \${edgeStart.toFixed(2)}%\`);
      stops.push(\`rgba(\${rgb}, \${(op * 0.55).toFixed(3)}) \${(edgeStart + fw * 0.45).toFixed(2)}%\`);
    } else {
      stops.push(\`rgba(\${rgb}, 0) \${coreStart.toFixed(2)}%\`);
    }
    stops.push(\`rgba(\${rgb}, \${op.toFixed(3)}) \${coreStart.toFixed(2)}%\`);
    stops.push(\`rgba(\${rgb}, \${op.toFixed(3)}) \${coreEnd.toFixed(2)}%\`);
    if (fw > 0.05) {
      stops.push(\`rgba(\${rgb}, \${(op * 0.55).toFixed(3)}) \${(edgeEnd - fw * 0.45).toFixed(2)}%\`);
      stops.push(\`rgba(\${rgb}, 0) \${edgeEnd.toFixed(2)}%\`);
    } else {
      stops.push(\`rgba(\${rgb}, 0) \${coreEnd.toFixed(2)}%\`);
    }
    $("colVeil").style.background = \`linear-gradient(to right, \${stops.join(", ")})\`;
    $("colVeil").style.opacity = s.columnOpacity;
  }

  if (mode === "dark" && svgs.darkRail) {
    $("colRails").innerHTML = svgs.darkRail
      .replace(/<defs>[\\s\\S]*?<linearGradient\\s+id="readVeil"[\\s\\S]*?<\\/linearGradient>\\s*<\\/defs>/, "")
      .replace(/<rect[^>]*fill="url\\(#readVeil\\)"[^>]*\\/>/, "");
    $("colRails").style.opacity = s.columnOpacity;
  } else {
    $("colRails").innerHTML = "";
  }

  $("guides").classList.toggle("show", $("showGuides").checked && op > 0.001);
  $("gEdgeStart").style.left = edgeStart + "%";
  $("gCoreStart").style.left = coreStart + "%";
  $("gCoreEnd").style.left = coreEnd + "%";
  $("gEdgeEnd").style.left = edgeEnd + "%";
}

function switchMode(next) {
  mode = next;
  syncSlidersFromState();
  setStatus("已切换到" + (mode === "dark" ? "深色" : "浅色") + "预览");
}

function setStatus(msg, cls = "") {
  const el = $("status");
  el.textContent = msg;
  el.className = "status " + cls;
}

function resetDefaults() {
  state[mode] = { ...DEFAULTS[mode] };
  syncSlidersFromState();
  setStatus("已恢复默认（未保存）");
}

async function applyChanges() {
  setStatus("正在写入本地插件...");
  try {
    const res = await fetch("/api/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, ...state[mode] }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "保存失败");
    setStatus(\`已保存 ✓ 中心等效遮罩 \${Math.round(data.effectiveVeil * 100)}%\`, "ok");
  } catch (e) {
    setStatus("失败: " + e.message, "err");
  }
}

sliders.forEach((id) => {
  $(id).addEventListener("input", () => {
    const v = parseFloat($(id).value);
    if (id === "coreWidth" || id === "featherWidth") state[mode][id] = v;
    else state[mode][id] = v / 100;
    updateLabelsAndPreview();
  });
});
$("colSimWidth").addEventListener("input", updateLabelsAndPreview);
$("showGuides").addEventListener("change", updateLabelsAndPreview);

async function init() {
  const [stRes, dcRes, lcRes, drRes] = await Promise.all([
    fetch("/api/state"),
    fetch("/assets/arc-equal-chat.svg"),
    fetch("/assets/archival-arc-light.svg"),
    fetch("/assets/telemetry-rails-equal.svg"),
  ]);
  state = await stRes.json();
  svgs.darkChat = await dcRes.text();
  svgs.lightChat = await lcRes.text();
  svgs.darkRail = await drRes.text();
  syncSlidersFromState();
}
init().catch((e) => setStatus("初始化失败: " + e.message, "err"));
</script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  if (!isAllowedHost(req)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    return res.end("Forbidden host");
  }
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);

  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(HTML);
  }

  if (req.method === "GET" && url.pathname === "/api/state") {
    try {
      const st = readState();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(JSON.stringify(st));
    } catch (e) {
      res.writeHead(500, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: e.message }));
    }
  }

  if (req.method === "GET" && url.pathname.startsWith("/assets/")) {
    const name = url.pathname.slice("/assets/".length);
    const file = ALLOWED_ASSETS[name];
    if (!file || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(fs.readFileSync(file, "utf8"));
  }

  if (req.method === "POST" && url.pathname === "/api/apply") {
    if (!isAllowedOrigin(req)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: "Forbidden origin" }));
    }
    try {
      const body = await readBody(req);
      const mode = body.mode === "light" ? "light" : "dark";
      const veilOpacity = clamp(body.veilOpacity, 0, 0.98, 0);
      const coreWidth = clamp(body.coreWidth, 40, 100, 84);
      const featherWidth = clamp(body.featherWidth, 0, 25, 8);
      const chatOpacity = r2(clamp(body.chatOpacity, 0.05, 1, 0.5));
      const columnOpacity = r2(clamp(body.columnOpacity, 0.1, 1, mode === "dark" ? 0.5 : 0.9));

      if (mode === "dark") {
        const railSvg = fs.readFileSync(FILES.darkRail, "utf8");
        fs.writeFileSync(FILES.darkRail, applyDarkVeil(railSvg, veilOpacity, coreWidth, featherWidth), "utf8");

        const nodeOpacity = clamp(body.nodeOpacity, 0, 1, 0.92);
        const chatSvg = fs.readFileSync(FILES.darkChat, "utf8");
        fs.writeFileSync(FILES.darkChat, updateDarkNodeOpacity(chatSvg, nodeOpacity), "utf8");

        const theme = JSON.parse(fs.readFileSync(FILES.darkTheme, "utf8"));
        theme.wallpapers.chat.opacity = chatOpacity;
        theme.wallpapers.chatColumn.opacity = columnOpacity;
        fs.writeFileSync(FILES.darkTheme, JSON.stringify(theme, null, 2) + "\n", "utf8");
      } else {
        const theme = JSON.parse(fs.readFileSync(FILES.lightTheme, "utf8"));
        theme.wallpapers.chat.opacity = chatOpacity;
        if (veilOpacity <= 0.001) {
          if (fs.existsSync(FILES.lightVeil)) fs.unlinkSync(FILES.lightVeil);
          delete theme.wallpapers.chatColumn;
        } else {
          fs.writeFileSync(FILES.lightVeil, buildLightVeilSvg(veilOpacity, coreWidth, featherWidth), "utf8");
          theme.wallpapers.chatColumn = {
            src: "assets/archival-veil-light.svg",
            rendering: "auto",
            opacity: columnOpacity,
          };
        }
        fs.writeFileSync(FILES.lightTheme, JSON.stringify(theme, null, 2) + "\n", "utf8");
      }

      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, mode, effectiveVeil: r3(veilOpacity * columnOpacity) }));
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: false, error: e.message }));
    }
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Twilight Horizon Tuner listening on http://127.0.0.1:${PORT} (plugin: ${PLUGIN_DIR})`);
});
