# MESBG Commander

A lightweight companion app for **Middle-earth Strategy Battle Game** battles. Track army break points and hero resources for both sides without flipping through notes mid-game.

## What it does

During a game you often need a quick answer to: *how many models have I lost, am I broken, and what do my heroes still have left?* This app keeps that state in one place.

- **Good / Evil factions** — switch between sides; each has its own army size, losses, and character list
- **Army status** — set starting size, record units lost, and see live **50%** and **25%** threshold counts, plus army status (Normal / Broken / Defeated)
- **Characters** — add heroes (autocomplete from the generated profile catalog), then tap to adjust **Wounds**, **Might**, **Will**, and **Fate** as the game progresses
- **Tablet support** — dense army strip and multi-column character grid on larger screens; phones stay portrait with the classic boxed tracker
- **Local persistence** — army and character state is saved on device so you can leave and come back
- **Rulebooks (optional)** — import your own **PDF** or official **EPUB** via **BOOKS**; profile hits show **i** on the character card. EPUBs are indexed on open so pages match *your* edition. The app never ships or downloads books.

UI follows a minimal black/white style with a red accent (light for Good, inverted for Evil).

## Releases

Prebuilt Android APKs are published on the [Releases](https://github.com/HeavyRaptor/MESBG_NEO/releases) page.

## Rulebooks

Books are **user-supplied**. **BOOKS** has fixed slots for the three army guides + rules manual, plus **Other** — every slot accepts **PDF or EPUB**. Catalog: [`assets/books/bookCatalog.json`](assets/books/bookCatalog.json). LoTR PDF profile pages use the curated map [`assets/books/lotrPdfProfilePages.json`](assets/books/lotrPdfProfilePages.json); other guides fall back to on-device text scoring (Middle-earth PDF is skipped to avoid OOM). Hits cache per character; the card **i** appears only when a profile was found.

**Private bundle (planned, not implemented):** a private build flavor or private repo may pre-seed the same `bookId` files into app storage. Runtime stays identical to import — nothing changes for the public release pipeline.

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
