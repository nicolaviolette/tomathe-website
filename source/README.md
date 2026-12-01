# Tomathe – der anschauliche Schulrechner

50 Rechner für die Schulmathematik (Basics, Geometrie, Analysis, Lineare Algebra,
Analytische Geometrie, Stochastik) – jeweils mit Rechenweg und interaktiver Veranschaulichung.

## Aufbau
- `src/main.js` – Router (Hash-URLs wie `#/fraction-calculator`), Startseite
- `src/pages/*.js` – die Rechner, nach Kategorie
- `src/lib/` – Formelparser (inkl. Ableiten/Integrieren), Brüche, 2D-Plotter, 3D-Ansicht, Statistik
- `src/style.css`, `src/index.html`, `public/` (Bilder, CNAME)

Keine Laufzeit-Abhängigkeiten außer KaTeX (für Formeln).

## Bauen
```bash
npm install
npm run build     # erzeugt dist/
```
Den Inhalt von `dist/` auf GitHub Pages veröffentlichen (CNAME für tomathe.de ist enthalten).

## Neuen Rechner hinzufügen
In der passenden Datei unter `src/pages/` ein Objekt mit `path`, `title`, `sym`, `desc`, `intro`
und `render(F)` anlegen und ans exportierte Array hängen. `F` enthält die Bereiche
`F.inp`, `F.res`, `F.viz`, `F.steps`, `F.info`.
