# Get Seal Cube on every device

The game is a normal website in `dist/index.html` (one file, works offline).
This project also includes everything needed to make a Windows `.exe`, an
Android `.apk`, and an installable PWA.

---

## Easiest: let GitHub build the files for you (no installs)

1. Put this project on GitHub (new repository → **Upload files**, or `git push`).
2. Open the repository page → **Actions** tab.
3. Choose **Build Windows .exe** or **Build Android .apk** → **Run workflow**.
4. After a few minutes, open the run and download the file under **Artifacts**:
   - `Seal-Cube-Windows` → the installer and a portable `.exe`
   - `Seal-Cube-Android` → `app-debug.apk` (rename it to `SealCube.apk`)

On an Android phone, open the `.apk` and allow **install from this source**
when asked.

---

## Windows desktop app (`.exe`) on your own PC

One-time setup: install **Node.js 24 LTS** from <https://nodejs.org> (keep the
"Add to PATH" option). Then open **PowerShell** in this project folder
(File → Open in Terminal) and run:

```powershell
npm install
npm run dist:exe
```

When it finishes, the `release\` folder contains:

- `Seal Cube Setup X.Y.Z.exe` — normal installer with Start-menu and desktop shortcuts
- `SealCube-Portable-X.Y.Z.exe` — double-click to play, no installation

To run the desktop window while developing:

```powershell
npm run desktop
```

---

## Android app (`.apk`) on your own PC

1. Install **Node.js 24 LTS** from <https://nodejs.org>. Android builds also need Java 21, which recent Android Studio versions include.
2. Install **Android Studio** from <https://developer.android.com/studio>.
   In its setup wizard, install the **Android SDK** and accept its licences
   (`Android Studio → Settings → Languages & Frameworks → Android SDK`).
3. In **PowerShell** in this project folder:

```powershell
npm install
npm run apk:add      # creates the android\ project (only needed once)
npm run apk:build    # builds the APK
```

The finished file is at:

```text
android\app\build\outputs\apk\debug\app-debug.apk
```

Send it to your phone (USB, Google Drive, email…) and open it.

> The debug APK is signed with the standard debug key and is perfect for
> personal use. To publish on the Play Store, build a release bundle with
> `cd android; .\gradlew bundleRelease` and sign it with your own key.

---

## Installable app from the browser (PWA — works on iPhone too)

The game includes a web manifest, icons and an offline service worker.

1. Host the `dist\` folder on any static host:
   - **Easiest free option:** <https://app.netlify.com/drop> — drag the `dist` folder in.
   - Or GitHub Pages, Cloudflare Pages, or Vercel.
2. Open the hosted link:
   - **Chrome/Edge (desktop & Android):** click the install icon in the address bar,
     or menu → **Install Seal Cube**.
   - **iPhone/iPad:** open in Safari → Share → **Add to Home Screen**.

While developing on your phone over Wi‑Fi:

```powershell
npm run preview:host
```

Then open the `http://<your-pc-ip>:4173` address shown in the terminal on the phone.

---

## VS Code extension

The same game ships as a VS Code panel:

```powershell
cd vscode-extension
npm install
npm run package
```

This creates a `.vsix` file. In VS Code: **Extensions → … → Install from VSIX…**.
Or press **F5** in this repo to launch a test VS Code window.

---

## Rebuilding after you change code

```powershell
npm run build      # rebuild dist\ (the game itself)
npm run icons      # regenerate the app icons after editing scripts/make-icons.mjs
```

Then run `npm run dist:exe` or `npm run apk:build` again.

## Desktop-Goose-style roaming (Windows `.exe`)

In the packaged Windows app, setting a pet to **🌊 Desktop Roaming** opens a
transparent, always-on-top, borderless overlay that covers the whole desktop.
The pet roams over every window; transparent areas let clicks pass through, and
only the pet catches the mouse. This overlay is provided by the Electron shell
(`electron/main.cjs` + `electron/preload.cjs` + `src/desktop/DesktopOverlay.tsx`).

In a normal browser the same toggle roams the pet inside the browser window,
because a website cannot draw over other applications.

The first launch now opens **one starter egg**; Mochi is developer-exclusive and
is only added from the Admin panel's **Exclusive animals** section.

### Rebuilding the shipped Windows portable `.zip` / `.exe`

```powershell
npm run build
npx electron-builder --win --x64 --dir     # fresh release\win-unpacked
```

Zip `release\win-unpacked` to distribute the portable folder, or run
`npm run dist:exe` on Windows (or with Wine) for the installer.
