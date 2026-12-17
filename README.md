# Fart Bubbles

Fart Bubbles is an offline arcade game starring Bobo, a chubby monkey with an explosive talent. Chapter One follows the Great Poot Route through 40 stages across the Banana Jungle, Toasty Dunes, Guava Lagoon, Crystal Hollows, and Cloud Canopy.

## Install on Windows

1. Download `FartBubbles-Setup.exe` from the [latest GitHub release](https://github.com/fullstackjefsong/fart-bubbles/releases/latest), or run the copy in `release\` after building it yourself. Setup installs for the current user without admin rights, adds a Start menu shortcut, and offers a desktop shortcut.
2. Launch **Fart Bubbles** from Start or the desktop. It runs offline in a standalone Edge or Chrome app window with its own browser profile. It does not open a regular browser tab.
3. Close the game window to quit. Uninstall from **Settings > Apps > Installed apps**.

The launcher needs Edge or Chrome, but no local server or open port. To upgrade an older installation, close any Fart Bubbles windows and run the new setup over the existing installation.

## Play

- Move the mouse to aim; left-click to fire.
- Right-click or press **Space** to swap the current and next bubbles.
- Press **P** or **Esc** to pause or resume. The game also pauses when it loses focus.
- Press **M** or use **Game sound** to mute or unmute. The installed app plays the opening cinematic with sound right away; in a regular browser, sound starts on your first click.
- Toggle **Background music** separately for the original bossa-lofi loop.
- Press **1** to arm Super Shard (shatters up to four bubbles of the fruit it hits) or **2** to arm Accidental Explosion (blasts the bubbles around the hit). Specials are earned: shoot the glowing tokens that float onto the field to bank a charge (your shot keeps flying). Relaxed spawns 6 tokens per stage, Normal 4, Spicy 2; each fades after 13 seconds. A charge is spent on launch, even if you miss. Swap or press the same key again to disarm.
- The game opens with a short cinematic: a close-up of a perfect bubble pulls back to reveal where it came from. Click or press **Enter** to skip, then click again to open the map. **Title screen** replays the title from the map.
- The **Adventure map** shows five cartoon worlds, from Banana Jungle to the Cloud Canopy castle. Bobo waits at your current stage and hops ahead when you unlock new ones. Clear a stage to unlock the next; clear both chains on twin-chain stages. Replay any unlocked stage.
- Earn one star for clearing, two for meeting that stage's time target, and three for also triggering a 2x chain reaction. The map shows your saved best for each stage. The last stage reveals a Chapter Two teaser.
- **Normal** is the default. Choose **Relaxed** or **Spicy** from the map. Relaxed chains are about a third slower and 40% shorter than the base stage, Normal is about 15% slower and 20% shorter, and Spicy runs near full speed and length. The setting is saved and applies to the next round.

## Develop

Use Node.js 24 and npm. Packaging additionally requires Windows and Inno Setup 6 (`winget install JRSoftware.InnoSetup`).

```text
npm ci
npm run dev
npm test
npm run build
npm run installer
```

The installer command produces `release\FartBubbles-Setup.exe`. The installer is unsigned.
