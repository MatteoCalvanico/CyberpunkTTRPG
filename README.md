# ![Character dossier for Cyberpunk 2020, edition 2.01](docs/readme/banner-en.svg)

**[🇬🇧 English](README.md)** · [🇮🇹 Italiano](README.it.md)

Create a character for the **Cyberpunk 2020 tabletop RPG**, from choosing a role to filing a playable dossier. The app guides you through the English second-edition core rules, version 2.01. Switch between English and Italian at any step. Your characters and portraits stay in your browser and are available offline.

## Open the app

**Prepared Desktop copy or downloaded app package.** On macOS, double-click `Start.command`. You can also run `python3 serve.py --open` on macOS or Linux, or `py -3 serve.py --open` on Windows. The built app needs Python 3.9+ and a recent browser.

**Fresh source checkout.** Install Node.js 22.12+ and Python 3.9+, then run these commands in the project folder. The first install downloads the development dependencies.

```sh
npm ci
npm run build
python3 serve.py --open
```

Keep the launcher running during play. Use the same browser profile and local address to reopen your archive. [Open the local app](http://127.0.0.1:41730/).

![](docs/readme/divider.svg)

## Build a character

| In the builder | What to do |
| --- | --- |
| Role and identity | Open a role poster, read its special ability and career skills, then choose the role. Enter a handle, age and identifying details. |
| Statistics and Lifepath | Enter physical dice rolls or roll on screen. Choose cultural roots on the atlas or from its keyboard-accessible list. Record family, motivations and yearly events. The ten outcomes and languages follow page 34. Map markers help locate cultural choices. |
| Skills and starting funds | Allocate career and pickup skill points. Determine starting funds before shopping. You can reopen completed steps to make changes. |
| Street market | Browse **130 items** and your loadout on one screen. Search in either language, or filter by category, price, affordability and ownership. Open an item from the catalog, loadout or final report. For a custom item, enter its agreed price, Humanity Cost, notes and an optional catalog icon. |
| Portrait and final report | Upload a JPG, PNG or WebP. The photo station prepares a prompt from the character’s appearance, history, skills and equipment. To use it in ChatGPT, copy the prompt and attach your reference photo manually. Review the final report and file the dossier. |

### Save or move a character

Drafts save as you edit. Choose **Export ZIP** in the dossier index or archive to transfer a character or back it up before clearing browser data. The ZIP holds a versioned UTF-8 CSV and an optional portrait file referenced by its relative name. Importing creates a new copy. Older ZIPs and existing IndexedDB archives remain compatible. The library has no character-count cap. Each package can contain up to 1 MiB of CSV data and an 8 MiB portrait.

### Consult a source

Each catalog entry cites the printed page in the English core rulebook. The public app includes bilingual summaries for the 121 entries with descriptive prose. The other nine point to tables or model sheets. In a prepared local installation, **Read the original entry** opens the matching scan, including continuations across pages or columns. Custom items show the notes saved with the dossier.

## Add illustrations from your own book

The public app includes credited role and equipment symbols and an archival street photograph. For artwork from your own 254-page English v2.01 scan, install the optional Python packages `pypdf` and `Pillow`, then run the importer once.

```sh
python3 -m pip install pypdf Pillow
python3 scripts/import-book-art.py "/path/to/your/book.pdf"
```

The importer verifies the scan and writes the cover, its lettering and scene, ten role illustrations, three identified equipment illustrations and the catalog source excerpts to `local-art/`. The Techie and Medtechie illustrations come from their shared chapter. The launcher reads the local collection automatically. Re-running the importer adds responsive previews to an older collection. The full illustrations remain available for the role detail view.

Git, the web build and the redistributable ZIP exclude the private collection. The publisher requires written permission to distribute its artwork and logos. [R. Talsorian Games Homebrew Content Policy](https://rtalsoriangames.com/homebrew-content-policy/).

![](docs/readme/divider.svg)

## Development

The interface uses React, strict TypeScript and Vite. Features live in [src/features](src/features). The rules, character model, ZIP codec and IndexedDB storage are independent TypeScript modules. The loopback server uses the Python standard library.

Run `npm run dev` for hot reload. The Vite address has a separate browser archive. From the project root, run the checks and build the distributable app with the following commands.

```sh
npm run typecheck
npm test
python3 -m unittest discover -s test
npm run build
```

## Credits and licenses

- The original application code is available under the [MIT license](LICENSE).
- The role and item symbols are artist-drawn works from Game-icons. [Individual authors, sources and licenses](public/art/CREDITS.txt).
- The public banner uses a 1948 photograph of New York’s 52nd Street by William P. Gottlieb, from the Library of Congress collection. [Photograph credit and source](public/art/PHOTO.txt).
- The atlas uses public-domain Natural Earth coastlines. It depicts land without political boundaries. [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/).
- The bundled Barlow and Barlow Condensed fonts use the SIL Open Font License. [Barlow license](public/fonts/Barlow-LICENSE.txt) · [Barlow Condensed license](public/fonts/BarlowCondensed-LICENSE.txt).

This character builder is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
