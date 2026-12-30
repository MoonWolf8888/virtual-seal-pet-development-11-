// Builds the app and copies what the extension needs into vscode-extension/dist.
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const out = path.join(here, "dist");

execSync("npm run build", { cwd: root, stdio: "inherit" });
mkdirSync(out, { recursive: true });
copyFileSync(path.join(root, "dist", "index.html"), path.join(out, "app.html"));
await build({
  entryPoints: [path.join(root, "src", "pet", "leveling.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: path.join(out, "leveling.cjs"),
  logLevel: "warning",
});
console.log("Seal Cube extension built into vscode-extension/dist");
