# Armies of The Hobbit — EPUB spine pages 1–164

Source: `assets/epub/armies-hobbit.epub` (spine index ≈ printed “Page N” markers in each XHTML file).

**No local PDF** was found under `assets/pdf/` for this book (catalog lists both `.epub` and `.pdf`). This checklist is therefore **EPUB spine–based**.

**Only profile cards.** If the page is not a character/unit profile sheet → `none`.

Continuation-only pages (rules/mounts that continue a previous sheet with no new title card) → `none`.

Army composition / force-list pages → `none`.

Confirmation JSON (not for app lookup): [`assets/books/hobbitEpubProfilePages.json`](../assets/books/hobbitEpubProfilePages.json).

Coverage vs full catalog: [`docs/profile-map-coverage.md`](profile-map-coverage.md).

---

## EPUB issues / caveats

1. **No Hobbit PDF in the repo** — cannot verify printed-page == spine index against a PDF. Spine files are labelled `Page N` and appear 1:1 with those labels (164 pages).
2. **Reading order quirks** — many sheets put the **POINTS title after** the stats/flavor (same pattern as LoTR EPUB). Live text scoring can false-hit from flavor (Saruman-style); curated map is the reliable path.
3. **Letter-spacing** — some HTML still has spaced letters in body copy; POINTS headers are usually clean. Normalisation collapses spaces for matching.
4. **HTML entities** — occasional `&#9;` tab entities in extracted text (harmless after strip).
5. **Short/empty spines** — pages 1, 3, 7, 81, 113, 145, 160–164 are blank or near-blank section dividers.
6. **Gandalf (Thorin's Company)** — catalog has `Gandalf the Grey (Thorin's Company)` but it is **`trackable: false`**. No separate “Durin's Company” Gandalf. Map uses page 18 → that non-trackable name.

---

## Pages 1–8 (front matter)

| Page | Character(s) |
|-----:|--------------|
| 1 | none |
| 2 | none |
| 3 | none |
| 4 | none |
| 5 | none |
| 6 | none |
| 7 | none |
| 8 | none |

## Pages 9–79 (Forces of Good profiles)

| Page | Character(s) |
|-----:|--------------|
| 9 | Thorin Oakenshield |
| 10 | Fili the Dwarf · Kili the Dwarf |
| 11 | Dwalin the Dwarf · Balin the Dwarf |
| 12 | Bifur the Dwarf |
| 13 | Bofur the Dwarf |
| 14 | Bombur the Dwarf |
| 15 | Ori the Dwarf · Dori the Dwarf |
| 16 | Gloin the Dwarf · Nori the Dwarf |
| 17 | Oin the Dwarf |
| 18 | Gandalf the Grey (Thorin's Company) |
| 19 | Bilbo Baggins |
| 20 | Thror, King Under the Mountain |
| 21 | Thrain, Son of Thror |
| 22 | Young Thorin Oakenshield |
| 23 | Young Dwalin the Dwarf · Young Balin the Dwarf |
| 24 | Erebor Dwarf Warrior · Erebor Dwarf Captain |
| 25 | Grim Hammer Captain · Grim Hammer Warrior |
| 26 | Dain Ironfoot, Lord of the Iron Hills |
| 27 | Iron Hills Captain |
| 28 | Iron Hills Warrior |
| 29 | Iron Hills Goat Rider |
| 30 | Iron Hills Ballista · Iron Hills Dwarf Crew · Iron Hills Dwarf Siege Veteran |
| 31 | Iron Hills Chariot |
| 32 | Thorin Oakenshield, King Under the Mountain |
| 33 | Fili the Dwarf, Champion of Erebor · Kili the Dwarf, Champion of Erebor |
| 34 | Balin the Dwarf, Champion of Erebor |
| 35 | Dwalin the Dwarf, Champion of Erebor |
| 36 | Bofur the Dwarf, Champion of Erebor · Bifur the Dwarf, Champion of Erebor |
| 37 | Bifur the Dwarf, Champion of Erebor · Bombur the Dwarf, Champion of Erebor |
| 38 | Ori the Dwarf, Champion of Erebor |
| 39 | Dori the Dwarf, Champion of Erebor · Nori the Dwarf, Champion of Erebor |
| 40 | Oin the Dwarf, Champion of Erebor |
| 41 | Dwarf King · Gloin the Dwarf, Champion of Erebor |
| 42 | none |
| 43 | Bard the Bowman |
| 44 | Bard's Family · Bain, Son of Bard |
| 45 | Sigrid · Tilda |
| 46 | Master of Lake-town |
| 47 | Alfrid the Councillor |
| 48 | Braga, Captain of the Guard |
| 49 | Lake-town Guard · Lake-town Guard Captain |
| 50 | Lake-town Militia · Lake-town Militia Captain |
| 51 | Hilda-Bianca · Percy, Lake-town Archer |
| 52 | Bilbo Baggins, Master Burglar |
| 53 | Girion, Lord of Dale |
| 54 | Warrior of Dale · Captain of Dale |
| 55 | Windlance · Dale Siege Veteran |
| 56 | none |
| 57 | Elrond, Master of Rivendell |
| 58 | Arwen Undomiel |
| 59 | Lindir of Rivendell |
| 60 | Rivendell Captain · Bilbo Baggins, Ageing Hobbit |
| 61 | Rivendell Knight · Rivendell Warrior |
| 62 | Thranduil, King of the Woodland Realm |
| 63 | none *(Thranduil rules / Great Elk continue)* |
| 64 | Legolas Greenleaf, Prince of Mirkwood |
| 65 | Tauriel, Ranger of Mirkwood |
| 66 | Mirkwood Elf Warrior · Mirkwood Elf Captain |
| 67 | Mirkwood Elf Knight |
| 68 | Palace Guard · Palace Guard Captain |
| 69 | Mirkwood Ranger · Mirkwood Ranger Captain |
| 70 | none |
| 71 | Saruman the White |
| 72 | Radagast the Brown |
| 73 | none *(Radagast mounts / sleigh / eagle continue)* |
| 74 | Galadriel, Lady of Light |
| 75 | Thrain the Broken |
| 76 | Beorn (Man) |
| 77 | Beorn the Bear |
| 78 | Gwaihir |
| 79 | Great Eagle · Fledgeling Great Eagle |

## Pages 80–114 (Good army lists / Evil section break)

| Page | Character(s) |
|-----:|--------------|
| 80 | none |
| 81 | none |
| 82 | none |
| 83 | none |
| 84 | none |
| 85 | none |
| 86 | none |
| 87 | none |
| 88 | none |
| 89 | none |
| 90 | none |
| 91 | none |
| 92 | none |
| 93 | none |
| 94 | none |
| 95 | none |
| 96 | none |
| 97 | none |
| 98 | none |
| 99 | none |
| 100 | none |
| 101 | none |
| 102 | none |
| 103 | none |
| 104 | none |
| 105 | none |
| 106 | none |
| 107 | none |
| 108 | none |
| 109 | none |
| 110 | none |
| 111 | none |
| 112 | none |
| 113 | none |
| 114 | none |

## Pages 115–143 (Forces of Evil profiles)

| Page | Character(s) |
|-----:|--------------|
| 115 | Azog, the Defiler |
| 116 | Bolg, Spawn of Azog |
| 117 | Yazneg, Hunter Orc Captain |
| 118 | Narzug, Hunter Orc Captain · Fimbul, Hunter Orc Captain |
| 119 | Hunter Orc Captain · Hunter Orc Warrior |
| 120 | Fell Warg · Hunter Orc Warg Rider |
| 121 | Goblin Mercenary Captain |
| 122 | Gundabad Berserker · Goblin Mercenary |
| 123 | Gundabad Orc Captain · Gundabad Orc Warrior |
| 124 | Gundabad Ogre · Gundabad Troll |
| 125 | Troll Brute · Orc Commander (Great Beast) · Orc Commander |
| 126 | War Bat |
| 127 | Gundabad Catapult Troll |
| 128 | Sauron, the Necromancer |
| 129 | The Keeper of the Dungeons |
| 130 | Nazgul of Dol Guldur (Witch King) · Nazgul of Dol Guldur (Khamul) · Nazgul of Dol Guldur (Dark Headsman) · Nazgul of Dol Guldur (The Forsaken) · Nazgul of Dol Guldur (The Lingering Shadow) · Nazgul of Dol Guldur (The Abyssal Knight) · Nazgul of Dol Guldur (The Slayer of Men) |
| 131 | none *(Dol Guldur Nazgûl form rules continue)* |
| 132 | Mirkwood Giant Spider |
| 133 | Mirkwood Hunting Spider |
| 134 | none |
| 135 | The Goblin King |
| 136 | Gollum · Grinnah |
| 137 | The Goblin Scribe |
| 138 | Goblin Warrior · Goblin Captain |
| 139 | Bill the Troll |
| 140 | Bert the Troll |
| 141 | Tom the Troll |
| 142 | none |
| 143 | Smaug |

## Pages 144–164 (Evil army lists / back matter)

| Page | Character(s) |
|-----:|--------------|
| 144 | none |
| 145 | none |
| 146 | none |
| 147 | none |
| 148 | none |
| 149 | none |
| 150 | none |
| 151 | none |
| 152 | none |
| 153 | none |
| 154 | none |
| 155 | none |
| 156 | none |
| 157 | none |
| 158 | none |
| 159 | none |
| 160 | none |
| 161 | none |
| 162 | none |
| 163 | none |
| 164 | none |

---

## Notes / open questions for review

1. **Page 18** — mapped to `Gandalf the Grey (Thorin's Company)` (exists, non-trackable). Not bare `Gandalf the Grey`.
2. **Page 36–37** — Bifur Champion appears in POINTS on both pages in extract; listed with Bofur on **36** and Bombur on **37**. Map uses first page (**36**).
3. **Pages 44–45** — `Bard's Family` package + `Bain, Son of Bard` on 44; `Sigrid` · `Tilda` on 45.
4. **Page 55** — `Dale Siege Veteran` exists in catalog; no separate `Dale Siege Crew` name found.
5. **Page 76** — EPUB titles `Beorn` (Man race) → `Beorn (Man)`; page 77 → `Beorn the Bear`.
6. **Page 130–131** — all Dol Guldur Nazgûl catalog forms mapped to **sheet start 130** (LoTR Witch-king pattern); 131 is form text only → `none`.
7. **Page 125** — `Troll Brute` + `Orc Commander (Great Beast)` (commander sitting on the brute / War Beast composition). Plain `Orc Commander` is not on this sheet — likely another book if it exists as its own card.
8. **Iron Hills Chariot Crew** — catalog has it; not clearly titled as its own card on 31 (only chariot). Left off unless you want it on 31.
