# Rules Manual — section & entry pages (confirmation)

Sources (same edition, cross-checked by hand):

- EPUB: `assets/epub/rulebook.epub` (printed `Page N` ≈ spine index)
- PDF: `assets/pdf/Middle Earth Strategy Battle Game.pdf` (printed page = PDF page)

**Test expectations only** — not used by runtime lookup. See `assets/books/rulebookEpub*.json`.

## Sections (start pages)

| Section id | Heading (as printed) | Page | EPUB/PDF agree? |
|------------|----------------------|------|-----------------|
| heroic-actions | Heroic Actions | 78 | yes |
| universal-heroic-actions | Universal Heroic Actions | 80 | yes |
| specialised-heroic-actions | Specialised Heroic Actions | 82 | yes |
| weapons | Weapons | 103 | yes |
| missile-weapons | Missile Weapons | 107 | yes |
| wargear | Wargear | 108 | yes |
| using-magical-powers | Using Magical Powers | 113 | yes |
| magical-powers-list | Magical Powers List | 116 | yes |
| special-rules | Special Rules | 122 | yes |
| active-passive-special-rules | Active & Passive Special Rules | 123 | yes |
| list-of-special-rules | List of Special Rules | 124 | yes |

## Special rules (List of Special Rules)

Printed page where the entry heading appears (two-column pages share a page).

| Page | Entries |
|------|---------|
| 124 | Ancient Enemies (X), Blades of the Dead, Backstabbers, Bodyguard, Bane of Kings, Bane Weapons, Burly |
| 125 | Cave Dweller, Expert Shot, Dominant (X), Fearful, Fearless, Fell Sight, Expert Rider |
| 126 | Fly, General Hunter, Harbinger of Evil (X), Hatred (X) |
| 127 | Horse Lord, Large Target, Invisible, Leader (X), Master of Battle (X+), Mighty Blow |
| 128 | Mighty Hero, Poisoned Attacks, Monstrous Charge, Resistant to Magic, Mountain Dweller, Set Ablaze |
| 129 | Sharpshooter, Stalk Unseen, Shieldwall, Survival Instinct, Spectral Walk, Swift Movement |
| 130 | Sworn Protector (X), Throw Stones, Terror, Timid, Unyielding Combat Stance |
| 131 | Venom, Woodland Creature, Will of Evil |

Catalog strings like `Dominant (3)` / `Terror (Orc)` normalize to the base heading for lookup tests.

## Magical powers

| Page | Entries |
|------|---------|
| 116 | Aura of Command, Aura of Dismay, Banishment, Black Dart, Bladewrath, Blessing of the Valar, Blinding Light, Call Winds |
| 117 | Chill Soul, Collapse Rocks, Compel, Curse, Drain Courage, Enchant Blades, Enrage Beast, Flameburst |
| 118 | Fog of Disarray, Foil Magic, Fortify Spirit, Fury (X), Instil Fear, Nature's Wrath, Panic Steed, Paralyse |
| 119 | Protection of the Valar, Renew, Sorcerous Blast, Strengthen Will, Terrifying Aura, Transfix, Tremor |
| 120 | Wither, Wrath of Bruinen, Writhing Vines, Your Staff is Broken |

## Heroic actions

| Page | Entries |
|------|---------|
| 80 | Heroic Move (Universal Heroic Actions) |
| 81 | Heroic Shoot, Heroic Combat |
| 82 | Heroic Channelling, Heroic March |
| 83 | Heroic Resolve, Heroic Accuracy |
| 84 | Heroic Challenge |
| 85 | Heroic Defence, Heroic Strength, Heroic Strike |

## Wargear / weapons (definition pages)

| Page | Entries |
|------|---------|
| 103 | Weapons (section), Melee Weapons |
| 104 | Spear |
| 106 | Lance |
| 106 | Throwing weapon (rules text; whip counts as throwing weapon) |
| 107 | Missile Weapons chart: Bow, Crossbow, Elf bow, Great bow, Short bow, Throwing spear |
| 108 | Wargear |
| 109 | Elven Cloak |
| 110 | Armour, Shields, Heavy armour, Heavy Dwarf armour, Mithril armour |

## Missile Strength / Range (native UI — not page lookup)

From Missile Weapon Chart (p. 107), both formats:

| Weapon | Range | Strength |
|--------|-------|----------|
| Bow | 24" | 2 |
| Crossbow | 24" | 4 |
| Elf bow | 24" | 3 |
| Great bow | 24" | 4 |
| Short bow | 18" | 2 |
| Throwing spear | 8" | 3 |
| Throwing weapon | 6" | 3 |

Dwarf bow / longbow / Uruk-hai bow follow the generic “bow” row (24" / S2) unless a more specific chart row exists.
