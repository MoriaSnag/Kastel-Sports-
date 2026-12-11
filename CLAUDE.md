# Formwerk – Projektgedächtnis für Claude Code

Trainings-App mit Schwerpunkt Calisthenics (kein Spiel). Vanilla-JS-Module + DOM, kein Build-Schritt, Hochformat fürs iPhone (Web-App über „Zum Home-Bildschirm“), dunkel/orange. Stand: **v0.11.0** (Versionsnummer `VERSION` in app.js steht in den Einstellungen und unten im Baukasten; bei jeder Auslieferung erhöhen). Ausführliche Doku: `README.md`.

## Starten und prüfen
- Server: `python3 -m http.server 8057` in diesem Ordner, dann http://localhost:8057/
- Tests: `node --test tools/test.mjs`
- Durchlauf im Browser (braucht Playwright): `node tools/e2e.cjs [Bildordner]`
- Baukasten ↔ 3D-Figur (alle Vorlagen + Zufallshaltungen, Gelenke auf 2 cm genau): `node tools/baukasten.cjs`
- 3D-Galerie aller Übungen: `tools/figuren3d.html?von=0&n=72&cols=8` (auch `?ids=a,b`, `?sex=f`)
- Test-Zugriff in der Konsole: `window.FW`

## Aufbau
- `tools/uebungen.txt` – Quelle der 266 Übungen (+ 25 Physio; Mobility Beine & Hüfte im Block „Mobility Beine & Hüfte“, Animal Walks (Muster `animal`) und Sprünge (`plyo`) im Block „Animal Walks & Sprünge“ (Bewegungen gleichnamig in anim.js), Bewegungen mit `ed: 1` = echte Positionen wie im Baukasten). Übungsnamen einheitlich englisch, Feld 2 = `English Name;Deutscher Name` → `n` (Anzeige) + `d` (nur Suchbegriff, im Übungsblatt als „Deutsch: …“); Suche in app.js (`fold`) findet beide, ohne Umlaute/Bindestriche/Leerzeichen. Ids bleiben deutsch und stabil (Pläne/Log/`S.mods` hängen daran). NUR dort pflegen, dann `python3 tools/build.py <exercises.json>` → `js/exercises.js` (JSON: raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json).
- Physio-Übungen (Recovery): Bereich `p`, Muster `physio`, 11. Feld in `uebungen.txt` = Körperpartie `z` (Liste `ZONE` in plans.js). Eigene Bewegungen im Block „Physio / Reha“ in anim.js; zusätzliche Schlüssel `hs`/`hr` (Kopf neigen/drehen), `rt` (Oberkörper drehen), `el`, `cam`, Geräte `bandx`/`loop`.
- `js/plans.js` – Ziele `GOALS` (Ziel `beweglich` heißt in der App „Mobility“, Schwerpunkt `animal` = Animal Walks & Sprünge aus den Listen `ANIMAL.warm/walk/jump`), Skill-Pfade `SKILLS`, Vorlagen `T`, Planvorschlag `generate`, `defItem`. Varianten-Gruppen `VARIANTS` + `variantsOf(id)` (Skill-Pfade zählen mit): im Übungsblatt als Liste, im Plan per ⇄ (`vars`/`swap`), im Training per „Variante wählen“ (`wvars`, nur solange kein Satz erledigt ist). Neue Varianten: Zeile in `uebungen.txt`, Bewegung im Block „Varianten“ in anim.js (`['db', Achse, 1]` = nur eine Kurzhantel), Id in eine Gruppe von `VARIANTS`.
- `js/stats.js` – Auswertung (kcal = (MET − 1) × Grundumsatz/h nach Mifflin-St Jeor, `bmr`/`tdee`/`PAL`/`ACT` fürs Profil; Belastung = Anstrengung × Minuten, Bestwerte, Tendenz).
- `js/store.js` – Speicher in localStorage (`formwerk.save`), Sicherungs-Code. Angepasste Bibliotheks-Übungen liegen als Abweichung in `S.mods[id]` (nur geänderte Felder, ggf. `mv`/`anim`); `all()` in app.js legt sie über das Original (`mod: 1`), „Original wiederherstellen“ (`resetex`) löscht den Eintrag. Formular `newExSheet(e)` dient für neue und angepasste Übungen (`editex`, `saveEdit`).
- `js/anim.js` – Bewegungen `MOVES`: zwei Haltungen aus Hüfte `h`, Schulter `s`, Hand `ha`, Fuß `f` (optional `ha2`/`f2`; dritte Zahl = seitlicher Abstand in m), Geräte `p`, Anker `an`, Blick `view`. Zuordnung `BY_ID`/`BY_PAT`. `guess(text)` + `WORDS` ordnen eigenen Übungen per Schlüsselwort eine Bewegung zu (keine echte KI; Wortstamm, Umlaute, Mehrzahl, englische Namen; erstes Wort = Anzeigename, `_` = Leerzeichen). In der App erst nach Knopf „Animation erstellen“ (`nxmake`). Zeichnet auch die 2D-Strichfigur als Rückfall.
- `js/editor.js` – Baukasten für eigene Animationen (`mountEditor`, `fromMove`, `joints3`). Rechnet jede Haltung als 3D-Modell mit den echten Maßen der Figur (`setBody({dims, realPose})` aus app.js); Seite/Vorne/Hinten/Oben sind nur Blickrichtungen darauf (`V`/`unV`). Baukasten-Animationen tragen `ed: 1`: body.js (`edBuild`) nimmt die Punkte dann als echte Positionen (kein Verankern/Kürzen), Ellbogen/Knie über Richtpunkte `e`/`e2`/`k`/`k2` [x, y, seitlich m] mit derselben Gelenk-Lösung (`ik3` = body.js `limb`). Vorlagen werden über `realPose` so übernommen, wie die 3D-Figur sie zeigt; Drehen/Rundrücken/Kopf (`tw`, `c`, `rt` …) fallen weg. Geräte werden in allen Ansichten mit den Maßen aus body.js gezeichnet. Zweiter Arm/Bein wird beim ersten Ziehen eigenständig (`own`). Gespeichert als `e.anim` an der eigenen Übung (auch im Sicherungs-Code); `moveOf` nimmt `e.anim` zuerst (Arbeitskopie, `validAnim`). Aktionen `nxedit`, `edanim`, `edsave`.
- `js/body.js` – 3D-Figur: three.js r160 (`lib/`), CC0-Modell von Quaternius (`models/mann.glb`, `frau.glb`). Ein WebGL-Renderer malt in `canvas.b3[data-ex]`; `data-live` = bewegt, sonst Standbild aus dem Cache.
- `js/app.js` – Oberfläche: Seiten `PAGES`, Aktionen `A` über `data-a`, Eingaben `C` über `data-c`, `media(e, cls)` für die Figur. Trainings-Übersicht im Kreis: `PAGES.wover`, Blatt `woSheet`, Aktionen `wo/wmod/wsk/wmv/wgo`, übersprungen = `it.skip`. Rückkehr zur Übersicht (Supersätze) über `S.profile.ov` = `set` (nach jedem Satz) / `ex` (nach fertiger Übung, Standard) / `no`, Umschalter `wovm`; Übung antippen (Kreis oder Liste) = direkt weiter beim nächsten offenen Satz (`wo` → `wgo`), ✎ = Einstellungen (`wedit`, auch „✎ Anpassen“ im Training). Kein Flackern: `render()` setzt bei gleicher Seite `#main.still` (keine Einblend-Animation) und malt Figuren sofort (`paintNow` in body.js).
- `sw.js` – Offline-Speicher. Bei JEDER Änderung `CACHE` erhöhen, neue Dateien in `FILES` eintragen.

## Offene Punkte
- Animationen verfeinern: Griffhaltung an Stangen, Zwischenhaltungen (Burpee, Muscle-up) – bisher nur zwei Haltungen je Bewegung.
- Eigene Übungen: echte KI-Animation bräuchte einen Server oder eigenen API-Schlüssel.
- Auf einem echten iPhone ist die 3D-Leistung noch nicht geprüft.
- Ernährungs-/Kalorien-Tracker ist als eigene App gedacht, nicht hier.

## Veröffentlichen
Statische Dateien – z. B. als eigenes GitHub-Repo mit GitHub Pages. Lizenzen: three.js MIT (`lib/LICENSE-three.txt`), Figur CC0, Übungsauswahl nach free-exercise-db (Unlicense).
