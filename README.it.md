![Il logo dell’intestazione a sinistra della scena di copertina della parete dei ruoli](docs/readme/role-wall.webp)

[🇬🇧 English](README.md) · **[🇮🇹 Italiano](README.it.md)**

# Dossier personaggio

Crea un personaggio per il **gioco di ruolo da tavolo Cyberpunk 2020** e usa lo stesso dossier durante la partita. L’app ti guida attraverso le regole della seconda edizione del manuale base inglese, versione 2.01. Puoi passare dall’italiano all’inglese in qualsiasi fase. Personaggi e ritratti restano nel browser e sono disponibili offline.

## Apri l’app

[Apri il creatore di personaggi su GitHub Pages](https://matteocalvanico.github.io/CyberpunkTTRPG/). Gli aggiornamenti di `main` vanno online dopo i test e la compilazione. Per portare sul sito un personaggio creato in locale, esporta il suo ZIP e importalo nella versione online.

**Copia pronta sul Desktop o pacchetto scaricato.** Su macOS fai doppio clic su `Start.command`. Puoi anche eseguire `python3 serve.py --open` su macOS o Linux, oppure `py -3 serve.py --open` su Windows. Per avviare l’app già compilata servono Python 3.9+ e un browser recente.

**Prima apertura dai sorgenti.** Installa Node.js 22.12+ e Python 3.9+, poi esegui questi comandi nella cartella del progetto. Al primo avvio, `npm ci` scarica le dipendenze di sviluppo.

```sh
npm ci
npm run build
python3 serve.py --open
```

Lascia aperto il programma di avvio durante la partita. Per ritrovare i tuoi personaggi usa lo stesso profilo del browser e lo stesso indirizzo locale. [Apri l’app locale](http://127.0.0.1:41730/).

![](docs/readme/divider.svg)

## Crea un personaggio

| Nel creatore | Cosa fare |
| --- | --- |
| Ruolo e identità | Apri un manifesto, leggi la capacità speciale e le abilità di carriera, poi scegli il ruolo. Inserisci il nome di strada, l’età e i segni particolari. |
| Caratteristiche e percorso di vita | Inserisci il risultato dei tuoi dadi o usa quelli a schermo. Scegli le radici culturali sull’atlante o dall’elenco accessibile da tastiera. Ricostruisci famiglia, motivazioni ed eventi di ogni anno. I dieci esiti e le lingue seguono pagina 34. I punti sulla mappa aiutano a trovare le scelte culturali. |
| Abilità e fondi iniziali | Distribuisci i punti tra abilità di carriera e abilità personali. Determina i fondi prima degli acquisti. Puoi tornare sulle fasi completate e modificarle. |
| Mercato di strada | Consulta **130 articoli** e la tua dotazione nella stessa schermata. Cerca in entrambe le lingue o filtra per categoria, prezzo, disponibilità economica e articoli in dotazione. Puoi aprire una scheda da catalogo, dotazione e rapporto finale. Per un articolo personalizzato indica prezzo concordato, costo in Umanità, note e un’eventuale icona del catalogo. |
| Ritratto e rapporto finale | Carica un JPG, PNG o WebP. La postazione fotografica prepara un prompt basato su aspetto, storia, abilità ed equipaggiamento. Per usarlo in ChatGPT, copia il prompt e allega tu l’eventuale foto di riferimento. Controlla il rapporto finale e inserisci il personaggio completato nel roster. |

## Porta il personaggio al tavolo

- **Roster** raccoglie i personaggi pronti, con la campagna e il grado della capacità speciale. Apri un personaggio per giocare. In **Bozze** trovi i personaggi incompleti con la fase di creazione da riprendere.
- **Gioca** apre la scheda di sessione. Segna ferite, spese, Fortuna o munizioni mentre giochi. Nel diario puoi annotare il nome della campagna e quello che succede al tavolo. Per aggiungere dotazioni, apri il catalogo filtrabile e controlla il saldo previsto al prezzo concordato. La sezione **Dossier** si apre sui valori correnti e permette di consultare anche la scheda originale.
- **Avanzamento** registra i Punti Miglioramento (PI) per abilità. Per esempio, portare Osservare da +4 a +5 costa 40 PI. Se l’arbitro concede punti da distribuire più avanti, accantonali nella riserva generale. Alla prossima apertura della scheda scegli **Assegna i PI in riserva**, seleziona l’abilità e conferma l’aumento quando raggiungi il costo indicato (manuale base, pp. 53–54).
- **Archivio** raccoglie i personaggi ritirati. Puoi consultarne il dossier o ripristinare un personaggio nel roster per tornare a giocarlo.

### Salva o trasferisci un personaggio

Bozze e schede di sessione si salvano mentre scrivi. Usa l’esportazione ZIP nell’indice del dossier o nell’elenco dei personaggi per trasferire il personaggio o conservarne una copia prima di cancellare i dati del browser. Lo ZIP contiene un CSV UTF-8 con la versione del formato e un eventuale ritratto, richiamato nel CSV con un nome relativo. L’importazione crea una nuova copia. Gli ZIP precedenti e gli archivi IndexedDB già presenti rimangono compatibili. Puoi creare quanti personaggi vuoi. Ogni pacchetto può contenere fino a 1 MiB di dati CSV e un ritratto fino a 8 MiB.

### Consulta una fonte

Ogni articolo del catalogo rimanda alla pagina stampata del manuale base inglese. L’app pubblica comprende sintesi bilingui per le 121 voci descritte nel testo. Le altre nove rimandano a tabelle o schede tecniche. Nell’installazione locale predisposta, **Leggi la voce originale** apre il ritaglio corrispondente, comprese le continuazioni su altre colonne o pagine. Gli articoli personalizzati mostrano le note salvate nel dossier.

## Aggiungi le illustrazioni dalla tua copia del manuale

L’app pubblica include i simboli accreditati di ruoli e oggetti e una fotografia d’archivio. Per usare le illustrazioni della tua scansione inglese v2.01 da 254 pagine, installa i pacchetti Python opzionali `pypdf` e `Pillow`, poi esegui l’importatore una volta.

```sh
python3 -m pip install pypdf Pillow
python3 scripts/import-book-art.py "/percorso/del/tuo/manuale.pdf"
```

L’importatore verifica la scansione e salva in `local-art/` la copertina, la sua scritta e la scena a colori, dieci illustrazioni dei ruoli, tre di equipaggiamenti identificati e gli estratti per le voci di catalogo. Le illustrazioni di Tecnico e Medico provengono dal capitolo che condividono. Il programma di avvio carica la raccolta in automatico. Se hai una raccolta precedente, riesegui l’importatore per aggiungere le anteprime adatte alle varie dimensioni di schermo. Il dettaglio del ruolo mantiene l’immagine intera.

Git, la versione web compilata e lo ZIP distribuibile escludono la raccolta privata. L’editore richiede un’autorizzazione scritta per distribuire le sue illustrazioni e i suoi loghi. [Homebrew Content Policy di R. Talsorian Games](https://rtalsoriangames.com/homebrew-content-policy/).

![](docs/readme/divider.svg)

## Sviluppo

L’interfaccia usa React, TypeScript in modalità strict e Vite. Le funzionalità sono organizzate in [src/features](src/features). Regole, modello del personaggio, lettura e scrittura degli ZIP e archivio IndexedDB sono moduli TypeScript indipendenti. Il server locale usa la libreria standard di Python.

Con `npm run dev` le modifiche sono visibili mentre lavori. L’indirizzo di Vite ha un archivio del browser separato. Dalla cartella del progetto puoi verificare i tipi, eseguire i test e compilare la versione distribuibile con questi comandi.

```sh
npm run typecheck
npm test
python3 -m unittest discover -s test
npm run build
```

## Crediti e licenze

- Il codice originale dell’app è disponibile con [licenza MIT](LICENSE).
- Il banner del README affianca il logo del gioco all’illustrazione di copertina di Doug Anderson per il manuale base Cyberpunk 2020 v2.01, pubblicato da R. Talsorian Games. Il progetto ha l’autorizzazione scritta a pubblicare questa composizione nel README.
- I simboli dei ruoli e degli articoli sono opere disegnate dagli artisti di Game-icons. [Autori, fonti e licenze per ogni immagine](public/art/CREDITS.txt).
- La parete dei ruoli dell’app pubblica usa una fotografia della 52ª strada di New York, scattata da William P. Gottlieb nel 1948 e conservata dalla Library of Congress. [Crediti e fonte della fotografia](public/art/PHOTO.txt).
- L’atlante usa le coste di Natural Earth, dati di pubblico dominio. La mappa mostra le terre emerse senza confini politici. [Condizioni d’uso di Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).
- Barlow e Barlow Condensed sono distribuiti con la SIL Open Font License. [Licenza Barlow](public/fonts/Barlow-LICENSE.txt) · [Licenza Barlow Condensed](public/fonts/BarlowCondensed-LICENSE.txt).

This character builder is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.
