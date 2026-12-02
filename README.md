# MESBG Commander

A lightweight companion app for **Middle-earth Strategy Battle Game** battles. Track army break points and hero resources for both sides without flipping through notes mid-game.

## What it does

During a game you often need a quick answer to: *how many models have I lost, am I broken, and what do my heroes still have left?* This app keeps that state in one place.

- **Good / Evil factions** — switch between sides; each has its own army size, losses, and character list
- **Army status** — set starting size, record units lost, and see live **50%** and **25%** threshold counts, plus army status (Normal / Broken / Defeated)
- **Characters** — add heroes (with autocomplete from the MESBG character data), then tap to adjust **Wounds**, **Might**, **Will**, and **Fate** as the game progresses
- **Tablet support** — dense army strip and multi-column character grid on larger screens; phones stay portrait with the classic boxed tracker
- **Local persistence** — army and character state is saved on device so you can leave and come back

UI follows a minimal black/white style with a red accent (light for Good, inverted for Evil).

## Releases

Prebuilt Android APKs are published on the [Releases](https://github.com/HeavyRaptor/MESBG_NEO/releases) page.

## Development

React Native **0.81** (bare workflow, Android-focused).

```sh
npm install
npm start          # Metro
npm run android    # build & run (emulator or device)
```

### Demo seed (debug builds only)

After a reinstall wipes AsyncStorage, load sample armies + heroes:

```sh
npm run seed:android                 # default adb device
npm run seed:android -- emulator-5556
```

Or via adb directly:

```sh
adb shell am force-stop bobs.armytracker
adb shell am start -n bobs.armytracker/.MainActivity --ez seed_demo true
```

In a debug build with an empty list, tap **LOAD DEMO DATA** on the empty state.

See the [React Native environment setup](https://reactnative.dev/docs/set-up-your-environment) guide if you need JDK / Android SDK tooling.
