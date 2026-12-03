# MESBG Commander

Middle-earth Strategy Battle Game runs on careful phases, careful dice, and a lot of page-flipping. The table slows down when someone is hunting a special rule, a casting value, or whether that hero still has Fate left.

**MESBG Commander** is an **Android** companion (iOS possible later) that keeps the fight moving: faster rule finding, quicker stat checks, and a live track of changing character and army state — so the game stays about the battle, not the binder.

Make MESBG games more fun! Quick Book Rules for everyone.

**Open source. Offline-first. No accounts, no ads, no analytics, no tracking.** Rosters, books you import, and rule lookups all stay on your device. The only outbound links are optional **Games Workshop** store pages from **BOOKS** — they open in your system browser when you tap them; the app itself does not call home.

## Features

### Army tracker
- **Good / Evil** sides, each with its own size, losses, and roster
- Starting **SIZE**, live **units lost**, and **50% / 25%** break / defeated thresholds
- Status at a glance: **Willing → Broken → Defeated**

### Heroes on the table
- Add characters from the in-app profile catalog (autocomplete)
- Track **Wounds, Might, Will, Fate** as the game goes on — numbers go red at 0 wounds and mute when you push past a hero’s starting pool
- Flip a card for the combat line (**Mv Fv Sv S D A W C I**) and a **RULES** sheet
- Reorder or remove heroes with ↑ ↓ and a compact red **×**

### Rules without the rummage
Import **PDF or EPUB** copies you already own under **BOOKS** (army guides + rules manual + other). The app never ships or downloads books.

- **i** opens a matched army-guide profile page; soft guesses show **?** (pick a book) and a failed pick leaves a red **!** to retry
- **RULES** tags deep-link into *your* rules manual:
  - common **special rules**
  - **heroic actions** (including **Universal** for every hero)
  - **magical powers**
  - common **wargear** / weapons
- Named or unique kit (relics, companions, profile-only gear) opens that hero’s **character sheet** instead
- Missile weapons show native **range / Strength** on the tag

### Built for the table
- Phone and tablet layouts (dense strip + multi-column grid on larger screens)
- Local persistence — leave, come back, same game state
- Works without a network connection; optional GW store links (tap to open in the browser)
- Minimal black / white UI with a red accent (light for Good, inverted for Evil)

## Releases

Prebuilt Android APKs: [Releases](https://github.com/HeavyRaptor/MESBG_NEO/releases).

## Rulebooks

Books are **user-imported only**. Own a legal copy of anything you import. Fixed slots cover the three army guides and the rules manual; every slot accepts **PDF or EPUB**. Catalog: [`assets/books/bookCatalog.json`](assets/books/bookCatalog.json). Profile and rule lookups score against on-device book text for the edition you imported.

## Development

React Native **0.81** (bare workflow, Android-focused).

```sh
npm install
npm start          # Metro
npm run android    # build & run (emulator or device)
```

### Demo seed (debug builds only)

```sh
npm run seed:android                 # default adb device
npm run seed:android -- emulator-5556
```

Or:

```sh
adb shell am force-stop bobs.armytracker
adb shell am start -n bobs.armytracker/.MainActivity --ez seed_demo true
```

In a debug build with an empty list, tap **LOAD DEMO DATA** on the empty state.

See the [React Native environment setup](https://reactnative.dev/docs/set-up-your-environment) guide if you need JDK / Android SDK tooling.
