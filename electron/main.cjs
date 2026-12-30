/**
 * Seal Cube — Electron desktop shell.
 *
 * The main window runs the game (dist/index.html). When a pet is set to
 * "Desktop Roaming", a second transparent, borderless, always-on-top window
 * opens over the whole desktop and renders just the roaming pets — like
 * Desktop Goose. Clicks pass through the transparent areas; only the pets
 * catch the mouse (the renderer tells us when the cursor is over one).
 *
 * Build the installer/portable .exe with: npm run dist:exe
 */
const { app, BrowserWindow, Menu, shell, ipcMain, screen } = require("electron");
const path = require("node:path");

const isDev = process.env.SEAL_DEV === "1";
let mainWindow = null;
let overlayWindow = null;

const PRELOAD = path.join(__dirname, "preload.cjs");

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 340,
    minHeight: 600,
    backgroundColor: "#120b2e",
    autoHideMenuBar: true,
    title: "Seal Cube",
    icon: path.join(__dirname, "..", "public", "icons", "icon-512.png"),
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http")) {
      void shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  if (isDev) {
    void mainWindow.loadURL("http://localhost:5173");
  } else {
    void mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
    closeOverlay();
  });
}

function createOverlay() {
  if (overlayWindow) {
    overlayWindow.showInactive();
    return;
  }
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.bounds;
  overlayWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: true,
    hasShadow: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  overlayWindow.setAlwaysOnTop(true, "screen-saver");
  // Forward mouse moves so the page can hit-test pets; clicks pass through until a pet is under the cursor.
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  overlayWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"), { query: { overlay: "1" } });
  overlayWindow.once("ready-to-show", () => overlayWindow.showInactive());
  overlayWindow.on("closed", () => {
    overlayWindow = null;
  });
}

function closeOverlay() {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.close();
  overlayWindow = null;
}

ipcMain.on("overlay:start", () => createOverlay());
ipcMain.on("overlay:stop", () => closeOverlay());
ipcMain.on("overlay:interactive", (_event, interactive) => {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.setIgnoreMouseEvents(!interactive, { forward: true });
  }
});

app.whenReady().then(() => {
  createMainWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on("window-all-closed", () => {
  closeOverlay();
  if (process.platform !== "darwin") app.quit();
});
