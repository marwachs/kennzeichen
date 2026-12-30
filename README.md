# Kennzeichen

Kleine Web-App, die deutsche Kennzeichen als Grafik für die Fahrzeuganzeige erzeugt. Alles läuft lokal im Browser. Es gibt kein Konto, kein Backend und keine Speicherung.

Die Bilder sind nur für den Bildschirm im Auto bzw. für die Tesla-App gedacht. Sie sind kein amtliches Kennzeichen und dürfen nicht als Nummernschild am Fahrzeug verwendet werden.

## Benutzung

1. Unterscheidungszeichen, Buchstaben und Zahl eingeben. Das Bundesland der Stempelplakette wird aus dem Kürzel vorausgewählt.
2. Bei Bedarf E-, H- oder Saisonkennzeichen, ein- oder zweizeilige Darstellung und die Schrift wählen: klassisch, 3D schwarz matt oder hochglanz, Carbon matt oder glanz.
3. Die Vorschau prüfen und eine Datei exportieren:
   - Tesla-Decal 256×256 oder 128×128
   - LicensePlate 420×100 oder 420×200
   - hochauflösendes PNG

In der Tesla-App: Creations → Decals. Im Auto im Parkmodus: Toybox → Paint Shop → Decals. Für den USB-Weg den Stick als exFAT oder FAT32 formatieren und die PNG in den Ordner `LicensePlate` im Stammverzeichnis legen.

Die Beispielplatte beim Start ist `B AB 1234`.

## Lokal entwickeln

Voraussetzung: Node.js 22 und Google Chrome oder Chromium.

```bash
npm ci
npm run dev
npm test
npm run build
```

`npm run dev` startet die App unter `http://127.0.0.1:5173/`. Der Produktionsbuild liegt in `dist/`.

Für einen Unterpfad, etwa GitHub Pages unter `/kennzeichen/`:

```bash
BASE_PATH=/kennzeichen/ npm run build
```

Ohne `BASE_PATH` verwendet der Build relative Pfade. Dann muss die Seite mit Schrägstrich am Ende geöffnet werden, zum Beispiel `https://marwachs.github.io/kennzeichen/`.

## Veröffentlichung auf GitHub Pages

Das Repository ist für `https://github.com/marwachs/kennzeichen` und die Seite `https://marwachs.github.io/kennzeichen/` vorbereitet.

1. Den Inhalt dieses Ordners in das Repository auf den Branch `main` legen.
2. Unter Settings → Pages als Quelle GitHub Actions wählen.
3. Der Workflow `.github/workflows/pages.yml` testet, baut mit `BASE_PATH=/kennzeichen/` und veröffentlicht `dist/`.

## Schrift

Die amtliche FE-Schrift ist nicht frei lizenziert. Diese App bettet **GL-Nummernschild** (Mittelschrift und Engschrift) von Gutenberg Labo ein.

- Quelle: https://github.com/Gutenberg-Labo/GL-Nummernschild
- Lizenz: freie Nutzung, Kopie und Weitergabe mit oder ohne Änderung, kommerziell und nichtkommerziell, ohne Gewähr
- Lizenztext: `public/fonts/LICENSE.txt`

Die Prüfplakette verwendet **D-DIN** und **D-DIN Condensed** als freie Annäherung an DIN 1451 Mittel- und Engschrift.

- Quelle: https://github.com/amcchord/datto-d-din
- Lizenz: SIL Open Font License 1.1
- Lizenztext: `public/fonts/D-DIN-OFL.txt`

## Wappen

Die Stempelplakette zeigt das Landeswappen in der Variante, die auf der echten Plakette des jeweiligen Landes steht. Die SVG-Dateien stammen von Wikimedia Commons und sind dort als gemeinfrei gekennzeichnet. Quellen und die geprüften Referenzplaketten stehen in `public/wappen/SOURCES.md`.

Die Dateien dürfen urheberrechtlich weitergegeben werden. Hoheitszeichen der Länder und des Bundes unterliegen trotzdem eigenen Verwendungsregeln. Die Abbildungen hier dienen nur der privaten Bildschirmanzeige.
