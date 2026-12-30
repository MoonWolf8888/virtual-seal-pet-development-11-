# Seal Cube for VS Code

A pixel-art pet seal inside VS Code.

- Status bar item showing your streak and level
- The full Seal Cube app in an editor tab
- Notifications for level-ups and tank expansions when you open or return to VS Code

## Commands

| Command                      | What it does            |
| ---------------------------- | ----------------------- |
| Seal Cube: Open Seal Cube    | Open the pet            |
| Seal Cube: Feed a fish       | Drop a fish             |
| Seal Cube: Play ball         | Start or stop ball play |
| Seal Cube: Toggle lights     | Day or night            |

## Development

Press **F5** from the repository root, or:

```bash
node build.mjs     # build the app and copy it into dist/
npm run package    # build and create an installable .vsix
```
