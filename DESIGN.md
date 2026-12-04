# Design: Chain of Custody

A dark gallery where one red ribbon ties every claim to its evidence. Source: `assets/css/custody.css`, `assets/js/custody.js`.

## Colors

| Token | Value | Role |
|---|---|---|
| `--vitrine` | `#0b0a08` | Page ground (warm gallery black) |
| `--bone` / `--bone-2` | `#efe7d4` / `#aba18b` | Text on the dark ground |
| `--buff-hi` / `--buff` / `--buff-2` | `#f7efdc` / `#f1e6cc` / `#e3d5b4` | Archival paper, lit from the top left |
| `--ink` / `--ink-2` | `#1a140c` / `#5b4e3a` | Text and engraving on paper |
| `--rule` / `--rule-dark` | ink at 22% / bone at 14% | Hairlines on paper / on the dark ground |
| `--ribbon-face` / `--ribbon-back` / `--ribbon-edge` | `#b8141f` / `#6e0911` / `#3d040a` | Silk ribbon face, its underside after a twist, its edge |
| `--ribbon-hi` | `#ff8078` | The sheen line along the ribbon's face |
| `--brass` | `#c9a14a` | Pins where the ribbon touches an exhibit |
| `--thread` | `#9a917c` | Grey thread for private-repo stretches |
| `--stamp` | `#1f3d73` | Evidence stamps |

## Rules

Catalogue rules, not boxes. A 3px double rule opens every claims row, facts list and table head, with 1px hairlines (`--rule`) between rows. Every sheet carries a printed hairline frame 10px inside its edge.

## Typography

- **Libre Caslon Display**: the name, exhibit titles, claim numbers, the index.
- **Libre Caslon Text** 400/700 and true 400 italic (the motto): body and ledger text.
- **Special Elite**: accession numbers, dates, materials, stamps (typed registrar labels only).

## Components

- **Sheet**: buff panel with a lit two-layer shadow and a faint paper edge; holds the accession line, title, lede, claims row, dated ledger, materials and actions.
- **Claims row**: three numbers in Caslon Display between ink rules.
- **Ledger**: typed date column beside the entry, separated by dotted rules.
- **Stamp**: double-ruled typed stamp, rotated, striking in when its exhibit arrives. Variants: blue (verifiable), grey (private), red (corrected).
- **Vitrine**: screenshot on the dark ground with a typed caption.
- **Index**: typed accession list linking to every exhibit.

- **Plate**: an engraved ink diagram on lighter paper with its plate number (Plate I to V), drawn in inline SVG with hatching patterns and a red accent for what matters. Invented values carry an EXAMPLE VALUES tag. "View photograph" swaps in the real screenshot.

## Motion

The ribbon is built once from knot anchors in the DOM. Each stretch is sampled every 3px and turned into silk polygons that narrow to an edge every 540px and show the darker back until the next twist, with a sheen polyline on the face. Private stretches become a grey thread, the corrected number gets a loop, and brass pins mark each knot. A single clip rect reveals it as the viewport's 72% line passes, so one attribute changes per frame. In Zen this runs at 60 fps. Stamps strike once (420ms), plates fade between ink and photograph (380ms), and Lenis provides glide scroll. Under reduced motion the ribbon is drawn in full and nothing animates.
