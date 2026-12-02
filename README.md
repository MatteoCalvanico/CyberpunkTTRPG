# Character builder for Cyberpunk 2020

An English and Italian character creator and local archive for the Cyberpunk 2020 tabletop RPG, second edition, version 2.01. The street-terminal interface includes a role poster wall, identification record, statistics console, cultural atlas and Lifepath, skills ledger, illustrated market, forensic photo station and final report.

## Run

**Packaged app or prepared Desktop checkout** — on macOS, double-click **Start.command**. On Linux/macOS, run `python3 serve.py --open`. On Windows use `py -3 serve.py --open`. Running the built app requires only Python 3.9+ and a recent browser.

**Fresh source checkout** — install Node.js 22.12+ and run the following in the project folder. The first install downloads development dependencies.

```sh
npm ci
npm run build
python3 serve.py --open
```

The stable local address is [127.0.0.1:41730](http://127.0.0.1:41730/). Keep the launcher running during play. Use the same browser profile and address to see your existing library. The app works offline after the build. For development, `npm run dev` starts Vite with hot reload. Its address has a separate browser archive. Run the tests with `npm test`.

## At the table

- Open a poster to read the role’s special ability and career skills. Choose a role and continue through the dossier. You can revisit completed sections.
- Select a cultural origin on the atlas or using its accessible list. The ten outcomes and languages come from page 34 of the English v2.01 core book. Map points are navigation aids for cultural choices. The public-domain Natural Earth land outlines omit political borders.
- Enter physical dice results or use the on-screen rollers. Set starting funds, then open the market. Search both languages, choose an illustrated category or filter by price, affordability and ownership. The catalog and editable loadout share one screen. Open an item from either section or the final report for its details and printed source. The built-in catalog covers 130 entries. Record additional items with their agreed price, Humanity Cost, notes and an optional catalog icon.
- Upload a JPG, PNG or WebP portrait locally. The bilingual prompt uses the character’s appearance, history, skills and equipment. To use a reference photo in ChatGPT, attach it yourself and copy the prompt.
- Drafts save during editing. Export ZIP from the index or archive to transfer a character. The versioned UTF-8 CSV contains character data and a relative reference to the optional portrait file. Import creates a new copy. The format and IndexedDB library are compatible with earlier versions. The app has no character-count cap. Each package supports a CSV up to 1 MiB and a portrait up to 8 MiB.

## Catalog sources

The catalog identifies each source by its printed page in the English v2.01 core book. For the 121 entries with descriptive text, the public app includes short summaries written in English and Italian. Nine items refer to tables or model sheets. In the prepared local installation, **Read the original entry** opens the corresponding scan from the book, including continuations across pages or columns. Custom items show the notes recorded in the dossier.

## Artwork

The redistributable app bundles credited, artist-drawn [Game-icons](public/art/CREDITS.txt) for every catalog item and role. Its fallback banner is a [1948 photograph by William P. Gottlieb](public/art/PHOTO.txt). All of these assets work offline. The atlas uses land data from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).

The desktop installation can also display artwork from a local copy of the user's 254-page v2.01 scan. With Python packages `pypdf` and `Pillow` available, run this once:

```sh
python3 scripts/import-book-art.py "/path/to/your/book.pdf"
```

The importer verifies the scan before selecting illustrations. It writes the cover, its lettering and color scene, ten role illustrations and three identifiable item illustrations, along with local source images for catalog entries, to `local-art/`. The two technical careers draw on their shared Techies chapter. The local launcher displays this art automatically. The local collection is kept out of Git, the web build and the redistributable ZIP. Distribution of RTG art and logos requires the publisher’s written permission under its [Homebrew Content Policy](https://rtalsoriangames.com/homebrew-content-policy/).

## Italiano

Nella copia pronta sul Desktop fai doppio clic su **Start.command**. Per una copia clonata da GitHub, esegui prima `npm ci` e `npm run build`. Puoi cambiare lingua con **EN / IT** in qualsiasi fase.

Apri un manifesto per scegliere il ruolo. Il verbale raccoglie i segni particolari, l’atlante permette di scegliere le origini e il mercato parte dai fondi iniziali. Catalogo e dotazione sono nella stessa schermata. Puoi cercare in entrambe le lingue e filtrare per categoria, prezzo, disponibilità economica e articoli in dotazione. Apri una scheda per leggere la sintesi o consultare la voce nella tua copia inglese del manuale. Nel laboratorio fotografico puoi caricare una foto e copiare il prompt personalizzato. Il dossier finale riunisce conti, dotazione e storia. I personaggi restano nel browser. Esporta uno ZIP per trasferirli o prima di cancellare i dati locali. I vecchi ZIP conservano dati e ritratto.

Nella copia sul Desktop, **Leggi la voce originale** apre il ritaglio della scansione inglese. La versione distribuibile include le sintesi bilingui e i riferimenti di pagina. Le tavole del manuale sono predisposte nella copia locale sul Desktop. Nell’app distribuibile si usano i simboli accreditati e la fotografia d’archivio. Per abilitare le tavole su un altro computer, esegui l’importatore sopra con la medesima scansione. Tutte le immagini dell’interfaccia provengono dal manuale o da fonti d’autore.

## Code and credits

The React + Vite frontend is organized by feature in [src/features](src/features). React owns form state and rendering. The rules, character model, ZIP codec and IndexedDB persistence are independent JavaScript modules. The loopback server uses the Python standard library.

The [MIT license](LICENSE) covers the original application code. The bundled Barlow fonts carry their SIL Open Font Licenses in [public/fonts](public/fonts). Third-party artwork retains the licenses listed with its attribution.

This character builder is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
