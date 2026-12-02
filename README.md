# Streetfolio

A local character builder and archive for the Cyberpunk 2020 tabletop RPG, second edition, version 2.01. English is the default. Switch to Italian at any point in a dossier.

## Run locally

Requires Python 3 and a current browser. No package installation, account, API key or internet connection is needed to play.

- **macOS** — double-click **Start Streetfolio.command** in the project folder. You can also run `python3 serve.py --open` in Terminal.
- **Windows** — run `py -3 serve.py --open` in the project folder.
- **Linux** — run `python3 serve.py --open`.

The app opens at [127.0.0.1:41730](http://127.0.0.1:41730/). Keep the launcher running while using Streetfolio. Returning to the same address in the same browser profile opens the same local archive. Export a ZIP before clearing browser data or moving to a new device.

## Create and keep a character

1. Choose a role and enter the character’s identity. Set statistics with the method agreed with the referee.
2. Work through the Lifepath, career skills and pick-up skills. Record physical dice or let the app roll for you. The resulting choices travel with your dossier.
3. Calculate starting funds and choose equipment. The catalog covers a selection from the core book. For other items, enter the table-approved price, Humanity Cost and notes yourself. Core book page numbers in the interface refer to printed pages of the English v2.01 edition.
4. Upload a portrait, or copy the generated prompt into ChatGPT and bring the resulting image back. If you want ChatGPT to use a reference photo, attach it to the chat yourself. The app makes no external generator requests.
5. Review the sheet and save it to **My characters**. Drafts save as you work. Reopen any dossier to edit it. There is no application-imposed character count limit. Available storage depends on the device and browser.

**Export dossier** saves a ZIP containing a UTF-8 `character.csv` and an optional `portrait.jpg`, `portrait.png` or `portrait.webp`. The CSV includes a format version and the relative portrait filename. Nested fields keep their structured values. **Import ZIP** validates the package and creates a new local character, including when a previous copy already exists. The size limits are 1 MiB per CSV and 8 MiB per portrait.

## Italiano

Nella cartella del progetto, su Mac fai doppio clic su **Start Streetfolio.command**. Su Windows usa `py -3 serve.py --open`, su Linux o macOS `python3 serve.py --open`. Serve Python 3. Con **IT** puoi cambiare lingua durante la creazione, conservando i dati inseriti e i tiri.

Il creatore guida dal ruolo al riepilogo. Puoi registrare i dadi fisici o tirarli nell’app, caricare un ritratto e copiare il prompt per ChatGPT. Per usare una foto come riferimento in ChatGPT, allegala tu alla chat. Le bozze e le schede restano nel profilo del browser. Da **I miei personaggi** puoi riaprire, esportare, importare o eliminare un dossier. Conserva uno ZIP prima di cancellare i dati del browser o cambiare dispositivo.

## Development

The frontend is static HTML, CSS and JavaScript modules. The Python standard-library server binds only to the loopback interface. Fonts and illustrations are bundled locally. Data is stored in IndexedDB. Run the tests with Node.js 22+ using `npm test` or `node --test test/*.test.mjs`.

## Credits and licensing

The [MIT license](LICENSE) covers the original application code. The bundled Barlow and Barlow Condensed fonts carry their SIL Open Font Licenses in [assets/fonts](assets/fonts). The city illustration and role portraits were generated for this project. Cyberpunk 2020 and the game material belong to their respective owners. Use of the game material is governed by the [R. Talsorian Games Homebrew Content Policy](https://rtalsoriangames.com/homebrew-content-policy/).

Streetfolio is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
