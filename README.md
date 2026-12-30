# Seal Cube: your pet seal in an acrylic cube

A pixel-art virtual pet in a glass cube. It swims, blows bubbles, comes up for
air and naps at night. It never starves while you're away.

## Streaks & levels

Each calendar day you visit adds to your streak. Missing a day resets it to 1.

| Level | Streak (days) | Title          | Benefit                                         |
| ----- | ------------- | -------------- | ----------------------------------------------- |
| 1     | 0             | Newcomer       | A fresh splash of joy                           |
| 2     | 2             | Steady Swimmer | Fish restore +50% belly                         |
| 3     | 4             | Foodie         | Gets hungry more slowly (+36 belly on level-up) |
| 4     | 6             | Charmer        | Petting gives +2 joy                            |
| 5     | 8             | Scarf Wearer   | Wears a scuba scarf                             |
| 6     | 11            | Bubble Vendor  | Bubbles appear twice as often                   |
| 7     | 15            | Crowned        | Wears a little crown                            |
| 8     | 22            | Seal Legend    | Petting and bopping give double joy             |

Each level-up also gives a one-off boost to joy and energy.

## The tank grows

Every 5 days of streak, the tank expands a little: 73 expansions in all. After a
full year (365 days) it is fully grown, twice as wide as the original cube.

From day 366, plants start growing on the seabed: kelp, sea grass, coral,
anemones, ferns and glowing bulbs. A few new ones sprout every couple of days,
each taking about a week to grow, until about 40 plants cover the floor a month
or so later.

Tank size and plants follow your current streak, just like levels: if the
streak resets, the tank goes back to the original cube.

## Roaming

From a 30-day streak, on a computer, the seal can leave the tank and roam the
whole screen. Choose **stay in tank** or **roam freely** under the buttons, or
press `R` to switch. A roaming seal comes home to eat, play ball and sleep.

## Homes

| Home        | Who lives there                   |
| ----------- | --------------------------------- |
| Aquarium    | Seal, Mochi                       |
| Ocean       | Manta ray, jellyfish, baby whale  |
| Lily Pond   | Axolotl                           |
| Forest Dam  | Otter                             |
| Icy Shore   | Penguin                           |
| Straw Field | Bunny                             |
| Meadow      | Duckling, swan                    |

Switch with the buttons above the tank, or by picking a pet. Every home keeps
running while you look at another. To move a species, change its `habitat` in
`src/pet/species.ts`. Land animals need a land home, sea animals a water one.

## Controls

- Tap or rub the seal to pet it
- Tap the water to call it over
- Tap the waterline to drop a fish
- **Feed / Play / Sleep / Sound / Music** buttons (music is a gentle generative music-box loop that starts after the first click)
- Keys: `F` feed, `B` ball, `L` lights, `P` pet, `R` switch home/roam, `H` hide the home

## Run in a browser

```bash
npm install
npm run dev      # development server
npm run build    # single-file build: dist/index.html
```

## Run in VS Code

1. Open this folder in VS Code and run `npm install` once.
2. Press **F5**. A second VS Code window opens with the extension running.
3. Click the `🔥 … 🐟 Lv …` item in the status bar, or run
   **Seal Cube: Open Seal Cube** from the Command Palette.

To keep it installed in your everyday VS Code:

```bash
cd vscode-extension
npm run package   # creates seal-cube-pet-1.1.0.vsix
```

Then, in the Extensions view, open the `…` menu and choose **Install from VSIX…**.

The extension shows the same app as the browser. It keeps its own save inside
VS Code, so browser and VS Code progress are separate.

## 📱 Install as an app (.exe / .apk / phone)

See **[PACKAGING.md](PACKAGING.md)** for step-by-step instructions. Quick summary:

- **Windows `.exe`:** `npm install` then `npm run dist:exe` → installers in `release/`
- **Android `.apk`:** `npm run apk:add` once, then `npm run apk:build`
- **No installs needed:** push to GitHub and run the **Build Windows .exe** or **Build Android .apk** Actions; download the files from the run's Artifacts
- **Phone/PWA:** host the `dist/` folder (e.g. <https://app.netlify.com/drop>) and choose **Install / Add to Home Screen**
- **VS Code:** install `vscode-extension/seal-cube-pet-1.1.0.vsix` via Extensions → … → Install from VSIX
- **App icons:** `node scripts/make-icons.mjs` regenerates everything in `public/icons/`
