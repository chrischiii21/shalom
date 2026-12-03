# Bible data

`<code>.json` files in the `BibleData` shape from `packages/shared/src/bible.ts`. The server reads them (verse previews, verse of the day) and the console bundles them for offline search.

| File | Translation | Source | Status |
| --- | --- | --- | --- |
| `kjv.json` | King James Version | eBible.org `eng-kjv2006_vpl.zip` | Public domain |
| `ceb1917.json` | Ang Biblia 1917 (Cebuano, "Bugna" edition) | CCEL `ccel.org/ccel/b/bible/ceb_b.xml` | Public domain |
| `tgl1905.json` | Ang Dating Biblia 1905 (Tagalog) | not found in a clean download yet | Public domain |

Rebuild them with:

- KJV: `node scripts/import-bible.mjs kjv eng-kjv2006_vpl.txt`
- Cebuano: `node scripts/ccel-to-vpl.mjs ceb_b.xml > ceb.txt`, then `node scripts/import-bible.mjs ceb1917 ceb.txt`

Only public-domain text goes here (see CLAUDE.md, Licensing notes). NIV, ESV and other modern translations need the publisher's written permission.
