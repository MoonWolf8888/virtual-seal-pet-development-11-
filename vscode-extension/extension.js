/**
 * Seal Cube: VS Code extension host.
 *
 * The panel shows the very same app as the browser (built into dist/app.html),
 * so every feature works in both places. This file only:
 *   - keeps the save in VS Code's storage,
 *   - counts login days, so the status bar and level-up messages work even
 *     while the panel is closed,
 *   - forwards Command Palette commands to the panel.
 *
 * Press F5 (or run `node vscode-extension/build.mjs`) to produce dist/.
 */
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const STATE_KEY = "sealCube.state";
const DIST = path.join(__dirname, "dist");
const NOT_BUILT = "Seal Cube isn't built yet. Run: node vscode-extension/build.mjs";

let context;
let levels; // shared level rules, compiled from src/pet/leveling.ts
let statusBar;
let panel = null;
let ready = false;
let queued = null;

const readSave = () => context.globalState.get(STATE_KEY) || {};

function writeSave(save) {
  context.globalState.update(STATE_KEY, save);
  updateStatus(save);
}

function updateStatus(save) {
  const isDev = (save.admin?.appMode ?? "dev") !== "public";
  const earned = save.earnedLevel || levels.levelFor(save.streak || 0).level;
  const def = levels.levelByNumber(Math.max(earned, isDev ? (save.admin?.level || 0) : 0));
  const petCount = Array.isArray(save.pets)
    ? save.pets.filter((p) => isDev || !p.isExclusive).length
    : 1;
  statusBar.text = `🔥 ${save.streak || 0}d · 🐾 ${petCount} · Lv ${def.level}${isDev ? " [Dev]" : ""}`;
  statusBar.tooltip = `Desktop Animal Companion (${isDev ? "Dev Mode" : "Public Mode"}): ${def.title}. ${def.benefit}\nLifetime active days: ${save.lifetimeDays || save.streak || 0}`;
}

/** Counts today's login while the panel is closed (an open panel does it itself). */
function processLogin() {
  if (panel) return;
  const save = readSave();
  const t = levels.loginTransition(save.lastDay, save.streak || 0);
  if (!t) return;
  const prevStreak = save.streak || 0;
  const prevLevel = save.earnedLevel || 1;
  const lifetimeDays = (save.lifetimeDays || prevStreak) + 1;
  const next = { ...save, streak: t.streak, lifetimeDays, earnedLevel: prevLevel, lastDay: levels.todayStr() };
  const news = [];

  if (t.streak > 0 && t.streak % levels.DAYS_PER_LEVEL === 0) {
    const newLv = prevLevel + 1;
    next.earnedLevel = newLv;
    const rewarded = Array.isArray(save.rewardedLevels) ? [...save.rewardedLevels] : [1];
    if (!rewarded.includes(newLv)) {
      rewarded.push(newLv);
      next.rewardedLevels = rewarded;
      next.pendingLevel = newLv;
      const def = levels.levelByNumber(newLv);
      news.push(`reached level ${newLv}: ${def.title}!`);
      if (levels.isMilestoneExpansionLevel(newLv)) {
        next.pendingTank = newLv;
        news.push("Your aquarium reached a milestone expansion!");
      }
    }
  }

  if (news.length) {
    vscode.window
      .showInformationMessage(`🐾 Companion ${news.join(" ")}`, "Open")
      .then((choice) => choice === "Open" && openPanel());
  } else if (t.streak === 1 && !t.firstEver) {
    if (prevStreak >= 2) {
      vscode.window.showInformationMessage(
        `🐾 Your ${prevStreak}-day streak reset to day 1 (your levels and ${lifetimeDays} lifetime days are safe!).`,
      );
    }
  }
  writeSave(next);
}

/** Adds the save data and a Content-Security-Policy to the built app. */
function withHost(html, save) {
  const nonce = crypto.randomBytes(16).toString("base64");
  const data = JSON.stringify({ save }).replace(/</g, "\\u003c");
  const head =
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src data:">` +
    `<script nonce="${nonce}">window.__SEAL_HOST__=${data};</script>`;
  // Replacer functions, so "$" in the save is never treated specially.
  return html
    .replace('<script type="module" crossorigin>', () => `<script type="module" nonce="${nonce}">`)
    .replace("<head>", () => `<head>${head}`);
}

function openPanel() {
  if (panel) return panel.reveal();
  let html;
  try {
    html = fs.readFileSync(path.join(DIST, "app.html"), "utf8");
  } catch {
    vscode.window.showErrorMessage(NOT_BUILT);
    return;
  }
  ready = false;
  panel = vscode.window.createWebviewPanel("sealCube", "Seal Cube", vscode.ViewColumn.One, {
    enableScripts: true,
    retainContextWhenHidden: true,
    localResourceRoots: [],
  });
  panel.onDidDispose(() => {
    panel = null;
    queued = null;
  });
  panel.webview.onDidReceiveMessage((message) => {
    if (message?.type === "save" && message.data) writeSave(message.data);
    if (message?.type === "ready") {
      ready = true;
      if (queued) panel.webview.postMessage({ type: queued });
      queued = null;
    }
  });
  panel.webview.html = withHost(html, readSave());
}

function send(type) {
  if (panel && ready) {
    panel.reveal();
    panel.webview.postMessage({ type });
  } else {
    queued = type;
    openPanel();
  }
}

function activate(ctx) {
  context = ctx;
  try {
    levels = require(path.join(DIST, "leveling.cjs"));
  } catch {
    vscode.window.showErrorMessage(NOT_BUILT);
    return;
  }

  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
  statusBar.command = "sealCube.open";
  statusBar.show();

  processLogin();
  updateStatus(readSave());

  ctx.subscriptions.push(
    statusBar,
    vscode.commands.registerCommand("sealCube.open", openPanel),
    vscode.commands.registerCommand("sealCube.feed", () => send("feed")),
    vscode.commands.registerCommand("sealCube.play", () => send("play")),
    vscode.commands.registerCommand("sealCube.lights", () => send("lights")),
    vscode.commands.registerCommand("sealCube.toggleAquarium", () => send("toggleAquarium")),
    // Coming back to VS Code counts as today's visit, even if it was left open overnight.
    vscode.window.onDidChangeWindowState((state) => state.focused && processLogin()),
  );
}

module.exports = { activate };
