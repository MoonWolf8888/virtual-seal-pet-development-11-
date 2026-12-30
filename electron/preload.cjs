// Tiny bridge between the renderer (the game) and the Electron desktop shell.
// contextIsolation stays on; only these three safe calls are exposed.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopCompanion", {
  /** Open the transparent full-screen companion overlay (Desktop Goose style). */
  start: () => ipcRenderer.send("overlay:start"),
  /** Close the overlay and return to the normal app window. */
  stop: () => ipcRenderer.send("overlay:stop"),
  /** When the cursor is over a pet the overlay receives clicks; otherwise they pass through. */
  setInteractive: (interactive) => ipcRenderer.send("overlay:interactive", Boolean(interactive)),
  /** True when running inside the packaged desktop app. */
  isDesktopShell: true,
});
